load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region.js');

var BATCH_PROCESSING_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/_unfinished/modules/batchProcessing/config.json';
var BATCH_PROCESSING_CONFIG = loadJson(BATCH_PROCESSING_CONFIG_PATH);

var REGION_KEY = 'batch_processing_region';
var OUTPUTS_KEY = 'batch_processing_outputs';
var PROFILE_KEY = 'batch_processing_machine_profile';
var RECIPE_KEY = 'batch_processing_recipe';
var BATCH_COUNT_KEY = 'batch_processing_batch_count';
var FUEL_UNITS_KEY = 'batch_processing_fuel_units';
var STATUS_KEY = 'batch_processing_status';
var REMAINING_TICKS_KEY = 'batch_processing_remaining_ticks';
var OUTPUT_COUNT_KEY = 'batch_processing_output_count';
var OUTPUT_ITEM_KEY = 'batch_processing_output_item';
var OUTPUT_DAMAGE_KEY = 'batch_processing_output_damage';

var BATCH_TIMER_ID = 175;
var EFFECTS_TIMER_ID = 176;
var BATCH_TIMER_TICKS = BATCH_PROCESSING_CONFIG.TimerIntervalTicks;
var ADMIN_CARD_ID = 'mts:ivv.idcard_seagull';
var EMPTY_RECIPE = 'empty';

function init(event) {
    var npc = event.npc;
    var storeddata = npc.getStoreddata();

    if (!storeddata.has(PROFILE_KEY)) {
        return;
    }

    batch_processing_update_skin(npc);

    var status = String(storeddata.get(STATUS_KEY));
    if (status == 'firing' || status == 'cooling') {
        if (!npc.getTimers().has(BATCH_TIMER_ID)) {
            npc.getTimers().start(BATCH_TIMER_ID, BATCH_TIMER_TICKS, true);
        }
        var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];
        batch_processing_start_effects(npc, profile);
    } else {
        if (npc.getTimers().has(BATCH_TIMER_ID)) {
            npc.getTimers().stop(BATCH_TIMER_ID);
        }
        if (npc.getTimers().has(EFFECTS_TIMER_ID)) {
            npc.getTimers().stop(EFFECTS_TIMER_ID);
        }
    }
}

function interact(event) {
    var npc = event.npc;
    var player = event.player;
    var storeddata = npc.getStoreddata();
    var offhand = player.getOffhandItem();
    var heldItem = player.getMainhandItem();

    if (offhand && !offhand.isEmpty() && offhand.getName() == ADMIN_CARD_ID) {
        batch_processing_admin_interaction(npc, player, heldItem);
        return;
    }

    if (!storeddata.has(PROFILE_KEY)) {
        tellPlayer(player, '&cThis machine has not been configured. Please contact staff.');
        return;
    }

    if (!storeddata.has(REGION_KEY)) {
        tellPlayer(player, '&cThis machine has no linked region. Please contact staff.');
        return;
    }

    var permissionId = 'regions.' + String(storeddata.get(REGION_KEY));
    var permission = loadPermissionData(permissionId);
    if (!permission || !permission.meta || !permission.meta._regionActive
        || (!permission.meta._regionAllInteract && !playerHasPermission(player, permissionId))) {
        tellPlayer(player, '&cYou do not have permission to use this machine.');
        return;
    }

    var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];
    var status = String(storeddata.get(STATUS_KEY));

    if (!heldItem || heldItem.isEmpty()) {
        if (status == 'ready') {
            batch_processing_collect(npc, player, profile);
        } else {
            batch_processing_show_status(player, profile, storeddata);
        }
        return;
    }

    if (status != 'idle') {
        tellPlayer(player, '&eThis machine is currently ' + status + '.');
        return;
    }

    var itemName = heldItem.getName();
    var itemDamage = heldItem.getItemDamage();

    for (var i = 0; i < BATCH_PROCESSING_CONFIG.FuelItems.length; i++) {
        var fuel = BATCH_PROCESSING_CONFIG.FuelItems[i];
        if (fuel.Item == itemName && fuel.Damage == itemDamage) {
            batch_processing_add_fuel(npc, player, heldItem, profile, fuel);
            return;
        }
    }

    var recipeId = String(storeddata.get(RECIPE_KEY));
    var inputRecipeId = null;

    for (var i = 0; i < profile.AllowedRecipes.length; i++) {
        var allowedRecipeId = profile.AllowedRecipes[i];
        var recipe = BATCH_PROCESSING_CONFIG.Recipes[allowedRecipeId];
        if (recipe.Input.Item == itemName && recipe.Input.Damage == itemDamage) {
            inputRecipeId = allowedRecipeId;
            break;
        }
    }

    if (inputRecipeId != null) {
        if (recipeId != EMPTY_RECIPE && inputRecipeId != recipeId) {
            var selectedRecipe = BATCH_PROCESSING_CONFIG.Recipes[recipeId];
            tellPlayer(player, '&cThis kiln already contains ' + selectedRecipe.DisplayName + '. Finish that firing before loading another recipe.');
            return;
        }

        var recipe = BATCH_PROCESSING_CONFIG.Recipes[inputRecipeId];
        var batches = Number(storeddata.get(BATCH_COUNT_KEY));

        if (batches >= recipe.MaxBatches) {
            tellPlayer(player, '&eThis kiln is full for that recipe.');
            return;
        }

        if (heldItem.getStackSize() < recipe.Input.Count) {
            tellPlayer(player, '&eI need ' + recipe.Input.Count + ' items to fill one batch.');
            return;
        }

        batch_processing_remove_held(player, heldItem, recipe.Input.Count);
        storeddata.put(RECIPE_KEY, inputRecipeId);
        storeddata.put(BATCH_COUNT_KEY, batches + 1);
        batch_processing_update_skin(npc);
        batch_processing_play_sound(npc, profile, 'Input');
        tellPlayer(player, '&aLoaded one ' + recipe.DisplayName + ' batch. ' + (batches + 1) + '/' + recipe.MaxBatches + ' batches loaded.');
        return;
    }

    for (var i = 0; i < BATCH_PROCESSING_CONFIG.FireLighters.length; i++) {
        var fireLighter = BATCH_PROCESSING_CONFIG.FireLighters[i];
        if (fireLighter.Item == itemName) {
            batch_processing_ignite(npc, player, heldItem, fireLighter, profile);
            return;
        }
    }

    tellPlayer(player, '&eI cannot use that item here.');
}

function timer(event) {
    if (event.id == EFFECTS_TIMER_ID) {
        var npc = event.npc;
        var storeddata = npc.getStoreddata();
        var status = String(storeddata.get(STATUS_KEY));

        if (status != 'firing' && status != 'cooling') {
            npc.getTimers().stop(EFFECTS_TIMER_ID);
            return;
        }

        var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];
        if (status == 'firing' || Math.random() < 0.5) {
            batch_processing_particles(npc, profile, status);
        }
        return;
    }

    if (event.id != BATCH_TIMER_ID) {
        return;
    }

    var npc = event.npc;
    var storeddata = npc.getStoreddata();
    var status = String(storeddata.get(STATUS_KEY));
    var remainingTicks = Number(storeddata.get(REMAINING_TICKS_KEY)) - BATCH_TIMER_TICKS;
    var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];

    if ((status == 'firing' || status == 'cooling') && remainingTicks <= 0) {
        batch_processing_advance(npc, profile);
        return;
    }

    storeddata.put(REMAINING_TICKS_KEY, remainingTicks);
    if (status == 'firing' && Math.random() < 0.5) {
        batch_processing_play_sound(npc, profile, 'Firing');
    }
}

function batch_processing_advance(npc, profile) {
    var storeddata = npc.getStoreddata();
    var status = String(storeddata.get(STATUS_KEY));
    var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];

    if (status == 'firing') {
        storeddata.put(STATUS_KEY, 'cooling');
        storeddata.put(REMAINING_TICKS_KEY, recipe.CoolingTicks);
        batch_processing_update_skin(npc);
        batch_processing_play_sound(npc, profile, 'Cooling');
    } else if (status == 'cooling') {
        var outputs = [];
        var batches = Number(storeddata.get(BATCH_COUNT_KEY));
        var outputCount = 0;
        for (var i = 0; i < batches; i++) {
            var result = Math.random() * 100 < recipe.FailRate.valueOf() ? recipe.FailedOutput : recipe.Output;
            outputs.push({ Item: result.Item, Damage: result.Damage, Count: result.Count });
            outputCount += result.Count;
        }

        storeddata.put(OUTPUTS_KEY, JSON.stringify(outputs));
        storeddata.put(OUTPUT_COUNT_KEY, outputCount);
        storeddata.put(STATUS_KEY, 'ready');
        storeddata.put(REMAINING_TICKS_KEY, 0);
        npc.getTimers().stop(BATCH_TIMER_ID);
        npc.getTimers().stop(EFFECTS_TIMER_ID);
        batch_processing_update_skin(npc);
        batch_processing_play_sound(npc, profile, 'Ready');
        batch_processing_particles(npc, profile, 'ready');
    }
}

function batch_processing_admin_interaction(npc, player, heldItem) {
    var storeddata = npc.getStoreddata();
    var adminItems = BATCH_PROCESSING_CONFIG.AdminItems;
    var configItem = adminItems.machine_profile;

    if (!heldItem || heldItem.isEmpty()) {
        var keys = Object.keys(adminItems);
        for (var i = 0; i < keys.length; i++) {
            var tool = adminItems[keys[i]];
            var item = player.getWorld().createItem(tool.Item, 0, 1);
            item.setCustomName(ccs(tool.Name));
            item.setLore([ccs(tool.Description)]);
            player.giveItem(item);
        }
        tellPlayer(player, '&eGiven the machine configuration tools.');
        return;
    }

    if (heldItem.getName() == adminItems.machine_region.Item) {
        var region = getRegionAtEntity(npc);
        if (!region) {
            tellPlayer(player, '&cNo region found at this machine.');
            return;
        }

        syncRegionPermission(region, loadRegionData(region));
        storeddata.put(REGION_KEY, region);
        tellPlayer(player, '&aMachine linked to region: &e' + region);
        return;
    }

    if (heldItem.getName() == adminItems.machine_advance.Item) {
        var status = String(storeddata.get(STATUS_KEY));
        if (!storeddata.has(PROFILE_KEY) || (status != 'firing' && status != 'cooling')) {
            tellPlayer(player, '&eThere is no active stage to advance.');
            return;
        }

        var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];
        batch_processing_advance(npc, profile);
        tellPlayer(player, '&aAdvanced the machine to its next stage.');
        return;
    }

    if (heldItem.getName() == 'minecraft:barrier') {
        if (storeddata.has(PROFILE_KEY)
            && (String(storeddata.get(STATUS_KEY)) != 'idle'
            || Number(storeddata.get(BATCH_COUNT_KEY)) > 0
            || Number(storeddata.get(OUTPUT_COUNT_KEY)) > 0)) {
            tellPlayer(player, '&cEmpty the machine before clearing its profile.');
            return;
        }

        storeddata.remove(PROFILE_KEY);
        tellPlayer(player, '&aCleared the machine profile. Machine contents were not changed.');
        return;
    }

    if (heldItem.getName() != configItem.Item) {
        tellPlayer(player, '&cThat item is not a machine configuration item.');
        return;
    }

    if (storeddata.has(PROFILE_KEY)
        && (String(storeddata.get(STATUS_KEY)) != 'idle'
        || Number(storeddata.get(BATCH_COUNT_KEY)) > 0
        || Number(storeddata.get(OUTPUT_COUNT_KEY)) > 0)) {
        tellPlayer(player, '&cEmpty the machine before changing its profile.');
        return;
    }

    var profileIds = Object.keys(BATCH_PROCESSING_CONFIG.MachineProfiles);
    var currentProfile = storeddata.has(PROFILE_KEY) ? String(storeddata.get(PROFILE_KEY)) : null;
    var currentIndex = currentProfile ? profileIds.indexOf(currentProfile) : -1;
    var nextProfile = profileIds[(currentIndex + 1) % profileIds.length];

    if (!storeddata.has(STATUS_KEY)) {
        storeddata.put(RECIPE_KEY, EMPTY_RECIPE);
        storeddata.put(BATCH_COUNT_KEY, 0);
        storeddata.put(FUEL_UNITS_KEY, 0);
        storeddata.put(STATUS_KEY, 'idle');
        storeddata.put(REMAINING_TICKS_KEY, 0);
        storeddata.put(OUTPUT_COUNT_KEY, 0);
        storeddata.put(OUTPUT_ITEM_KEY, '');
        storeddata.put(OUTPUT_DAMAGE_KEY, 0);
    }

    storeddata.put(PROFILE_KEY, nextProfile);
    batch_processing_update_skin(npc);
    tellPlayer(player, '&aMachine profile set to: &e' + BATCH_PROCESSING_CONFIG.MachineProfiles[nextProfile].DisplayName);
}

function batch_processing_update_skin(npc) {
    var storeddata = npc.getStoreddata();
    if (!storeddata.has(PROFILE_KEY)) {
        return;
    }

    var recipeId = String(storeddata.get(RECIPE_KEY));
    var batches = Number(storeddata.get(BATCH_COUNT_KEY));
    var status = String(storeddata.get(STATUS_KEY));
    var profile = BATCH_PROCESSING_CONFIG.MachineProfiles[String(storeddata.get(PROFILE_KEY))];
    var skinUrl = profile.SkinBaseUrl + recipeId + '_' + batches + '_' + status + '.png';

    if (npc.getDisplay().getSkinUrl() != skinUrl) {
        npc.getDisplay().setSkinUrl(skinUrl);
    }
}

function batch_processing_show_status(player, profile, storeddata) {
    var recipeId = String(storeddata.get(RECIPE_KEY));
    var batches = Number(storeddata.get(BATCH_COUNT_KEY));
    var fuelUnits = Number(storeddata.get(FUEL_UNITS_KEY));
    var status = String(storeddata.get(STATUS_KEY));

    if (status == 'idle') {
        var recipeText = recipeId == EMPTY_RECIPE
            ? 'no recipe loaded'
            : BATCH_PROCESSING_CONFIG.Recipes[recipeId].DisplayName + ' (' + batches + '/' + BATCH_PROCESSING_CONFIG.Recipes[recipeId].MaxBatches + ' batches)';
        tellPlayer(player, '&e' + profile.DisplayName + ': ' + recipeText + ', ' + fuelUnits + '/' + profile.FuelCapacity + ' fuel units.');
        return;
    }

    var secondsRemaining = Math.ceil(Number(storeddata.get(REMAINING_TICKS_KEY)) / 20);
    tellPlayer(player, '&e' + profile.DisplayName + ' is ' + status + '. About ' + secondsRemaining + ' seconds remain.');
}

function batch_processing_add_fuel(npc, player, heldItem, profile, fuel) {
    var storeddata = npc.getStoreddata();
    var fuelUnits = Number(storeddata.get(FUEL_UNITS_KEY));
    var freeCapacity = profile.FuelCapacity - fuelUnits;
    var acceptedItems = Math.min(heldItem.getStackSize(), Math.floor(freeCapacity / fuel.Units));

    if (acceptedItems <= 0) {
        tellPlayer(player, '&eThe machine cannot hold more fuel of that type.');
        return;
    }

    batch_processing_remove_held(player, heldItem, acceptedItems);
    storeddata.put(FUEL_UNITS_KEY, fuelUnits + acceptedItems * fuel.Units);
    batch_processing_play_sound(npc, profile, 'Fuel');
    tellPlayer(player, '&aAdded ' + acceptedItems * fuel.Units + ' fuel units.');
}

function batch_processing_remove_held(player, heldItem, amount) {
    var remaining = heldItem.getStackSize() - amount;
    if (remaining > 0) {
        var remainder = heldItem.copy();
        remainder.setStackSize(remaining);
        player.setMainhandItem(remainder);
    } else {
        player.setMainhandItem(player.getWorld().createItem('minecraft:air', 0, 1));
    }
}

function batch_processing_ignite(npc, player, heldItem, fireLighter, profile) {
    var storeddata = npc.getStoreddata();
    var batches = Number(storeddata.get(BATCH_COUNT_KEY));

    if (batches == 0) {
        batch_processing_play_sound(npc, profile, 'Reject');
        tellPlayer(player, '&eLoad at least one full batch before lighting the kiln.');
        return;
    }

    var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];
    var requiredFuel = recipe.FuelUnits * batches;
    var fuelUnits = Number(storeddata.get(FUEL_UNITS_KEY));

    if (fuelUnits < requiredFuel) {
        batch_processing_play_sound(npc, profile, 'Reject');
        tellPlayer(player, '&cThis firing needs ' + requiredFuel + ' fuel units, but the kiln has ' + fuelUnits + '.');
        return;
    }

    storeddata.put(FUEL_UNITS_KEY, fuelUnits - requiredFuel);
    storeddata.put(STATUS_KEY, 'firing');
    storeddata.put(REMAINING_TICKS_KEY, recipe.FiringTicks);

    var damage = heldItem.getItemDamage() + fireLighter.DamagePerUse;
    if (damage >= fireLighter.MaxDamage) {
        player.setMainhandItem(player.getWorld().createItem('minecraft:air', 0, 1));
    } else {
        var fireLighterCopy = heldItem.copy();
        fireLighterCopy.setItemDamage(damage);
        player.setMainhandItem(fireLighterCopy);
    }

    if (!npc.getTimers().has(BATCH_TIMER_ID)) {
        npc.getTimers().start(BATCH_TIMER_ID, BATCH_TIMER_TICKS, true);
    }

    batch_processing_update_skin(npc);
    batch_processing_start_effects(npc, profile);
    batch_processing_play_sound(npc, profile, 'Ignite');
    batch_processing_particles(npc, profile, 'ignite');
    tellPlayer(player, '&6The kiln is firing ' + batches + ' batch(es) of ' + recipe.DisplayName + '.');
}

function batch_processing_collect(npc, player, profile) {
    var storeddata = npc.getStoreddata();
    var outputs = [];

    if (storeddata.has(OUTPUTS_KEY)) {
        outputs = JSON.parse(String(storeddata.get(OUTPUTS_KEY)));
    } else {
        // Preserve output from machines that were already ready before this update.
        var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];
        var remaining = Number(storeddata.get(OUTPUT_COUNT_KEY));
        while (remaining > 0) {
            var count = Math.min(remaining, recipe.Output.Count);
            outputs.push({
                Item: String(storeddata.get(OUTPUT_ITEM_KEY)),
                Damage: Number(storeddata.get(OUTPUT_DAMAGE_KEY)),
                Count: count
            });
            remaining -= count;
        }
    }

    var first = outputs[0];
    var output = npc.getWorld().createItem(first.Item, first.Damage, 1);
    var stackSize = output.getMaxStackSize();
    var amount = 0;
    for (var i = 0; i < outputs.length && amount < stackSize;) {
        var result = outputs[i];
        if (result.Item != first.Item || result.Damage != first.Damage) {
            i++;
            continue;
        }

        var count = Math.min(stackSize - amount, result.Count);
        amount += count;
        result.Count -= count;
        if (result.Count == 0) {
            outputs.splice(i, 1);
        } else {
            i++;
        }
    }

    output.setStackSize(amount);
    player.giveItem(output);
    storeddata.put(OUTPUT_COUNT_KEY, Number(storeddata.get(OUTPUT_COUNT_KEY)) - amount);

    if (outputs.length == 0) {
        storeddata.remove(OUTPUTS_KEY);
        storeddata.put(RECIPE_KEY, EMPTY_RECIPE);
        storeddata.put(BATCH_COUNT_KEY, 0);
        storeddata.put(STATUS_KEY, 'idle');
        storeddata.put(OUTPUT_ITEM_KEY, '');
        storeddata.put(OUTPUT_DAMAGE_KEY, 0);
    } else {
        storeddata.put(OUTPUTS_KEY, JSON.stringify(outputs));
        storeddata.put(BATCH_COUNT_KEY, outputs.length);
    }

    batch_processing_update_skin(npc);
    batch_processing_play_sound(npc, profile, 'Collect');
    tellPlayer(player, '&aCollected ' + amount + ' finished item(s).');
}

function batch_processing_start_effects(npc, profile) {
    if (!npc.getTimers().has(EFFECTS_TIMER_ID)) {
        npc.getTimers().start(EFFECTS_TIMER_ID, profile.Effects.ParticleIntervalTicks, true);
    }
}

function batch_processing_play_sound(npc, profile, soundName) {
    var sound = profile.Effects.Sounds[soundName];
    npc.getWorld().playSoundAt(npc.getPos(), sound.Id, sound.Volume, sound.Pitch);
}

function batch_processing_particles(npc, profile, effect) {
    var world = npc.getWorld();
    if (world.getNearbyEntities(npc.getPos(), 24, 1).length == 0) {
        return;
    }

    var effects = profile.Effects;
    var x = npc.getX() + effects.ParticleOffsetX;
    var z = npc.getZ() + effects.ParticleOffsetZ;
    var opening = x + ' ' + (npc.getY() + effects.OpeningHeight) + ' ' + z;
    var vent = x + ' ' + (npc.getY() + effects.VentHeight) + ' ' + z;

    if (effect == 'ignite') {
        npc.executeCommand('/particle ' + effects.FlameParticle + ' ' + opening + ' 0.1 0.08 0.1 0.03 12 normal @a[r=24]');
        npc.executeCommand('/particle ' + effects.SmokeParticle + ' ' + vent + ' 0.05 0.05 0.05 0.02 5 normal @a[r=24]');
    } else if (effect == 'firing') {
        npc.executeCommand('/particle ' + effects.FlameParticle + ' ' + opening + ' ' + effects.FlameSpread + ' 0.3 ' + effects.FlameSpread + ' 0.01 12 normal @a[r=24]');
        npc.executeCommand('/particle ' + effects.SmokeParticle + ' ' + vent + ' 0.03 0.05 0.03 0.01 2 normal @a[r=24]');
    } else if (effect == 'cooling' || effect == 'ready') {
        var count = effect == 'ready' ? 4 : 1;
        npc.executeCommand('/particle ' + effects.SmokeParticle + ' ' + vent + ' 0.03 0.05 0.03 0.01 ' + count + ' normal @a[r=24]');
    }
}
