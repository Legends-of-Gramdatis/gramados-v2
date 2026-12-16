load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

var BATCH_PROCESSING_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/_unfinished/modules/batchProcessing/config.json';
var BATCH_PROCESSING_CONFIG = loadJson(BATCH_PROCESSING_CONFIG_PATH);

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

    if (status == 'firing' && remainingTicks <= 0) {
        var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];
        storeddata.put(STATUS_KEY, 'cooling');
        storeddata.put(REMAINING_TICKS_KEY, recipe.CoolingTicks);
        batch_processing_update_skin(npc);
        batch_processing_play_sound(npc, profile, 'Cooling');
        return;
    }

    if (status == 'cooling' && remainingTicks <= 0) {
        var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];
        var batches = Number(storeddata.get(BATCH_COUNT_KEY));
        storeddata.put(OUTPUT_ITEM_KEY, recipe.Output.Item);
        storeddata.put(OUTPUT_DAMAGE_KEY, recipe.Output.Damage);
        storeddata.put(OUTPUT_COUNT_KEY, recipe.Output.Count * batches);
        storeddata.put(STATUS_KEY, 'ready');
        storeddata.put(REMAINING_TICKS_KEY, 0);
        npc.getTimers().stop(BATCH_TIMER_ID);
        npc.getTimers().stop(EFFECTS_TIMER_ID);
        batch_processing_update_skin(npc);
        batch_processing_play_sound(npc, profile, 'Ready');
        batch_processing_particles(npc, profile, 'ready');
        return;
    }

    storeddata.put(REMAINING_TICKS_KEY, remainingTicks);
    if (status == 'firing' && Math.random() < 0.5) {
        batch_processing_play_sound(npc, profile, 'Firing');
    }
}

function batch_processing_admin_interaction(npc, player, heldItem) {
    var storeddata = npc.getStoreddata();
    var configItem = BATCH_PROCESSING_CONFIG.AdminItems.machine_profile;

    if (!heldItem || heldItem.isEmpty()) {
        var item = player.getWorld().createItem(configItem.Item, 0, 1);
        item.setCustomName(ccs(configItem.Name));
        item.setLore([ccs(configItem.Description)]);
        player.giveItem(item);
        tellPlayer(player, '&eUse this item on the machine to cycle its profile. Use a barrier to clear the profile.');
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
    var skinUrl = BATCH_PROCESSING_CONFIG.SkinBaseUrl + recipeId + '_' + batches + '_' + status + '.png';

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
    var outputCount = Number(storeddata.get(OUTPUT_COUNT_KEY));
    var amount = Math.min(64, outputCount);
    var output = npc.getWorld().createItem(
        String(storeddata.get(OUTPUT_ITEM_KEY)),
        Number(storeddata.get(OUTPUT_DAMAGE_KEY)),
        amount
    );

    player.giveItem(output);
    outputCount -= amount;
    storeddata.put(OUTPUT_COUNT_KEY, outputCount);

    if (outputCount <= 0) {
        storeddata.put(RECIPE_KEY, EMPTY_RECIPE);
        storeddata.put(BATCH_COUNT_KEY, 0);
        storeddata.put(STATUS_KEY, 'idle');
        storeddata.put(OUTPUT_ITEM_KEY, '');
        storeddata.put(OUTPUT_DAMAGE_KEY, 0);
    } else {
        var recipe = BATCH_PROCESSING_CONFIG.Recipes[String(storeddata.get(RECIPE_KEY))];
        storeddata.put(BATCH_COUNT_KEY, Math.ceil(outputCount / recipe.Output.Count));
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
    var angle = npc.getRotation() * Math.PI / 180;
    var x = npc.getX() - Math.sin(angle) * effects.FrontOffset;
    var z = npc.getZ() + Math.cos(angle) * effects.FrontOffset;
    var openingY = npc.getY() + effects.OpeningHeight;
    var ventY = npc.getY() + effects.VentHeight;

    if (effect == 'ignite') {
        world.spawnParticle(effects.FlameParticle, x, openingY, z, 0.1, 0.08, 0.1, 0.03, 12);
        world.spawnParticle(effects.SmokeParticle, x, ventY, z, 0.05, 0.05, 0.05, 0.02, 5);
    } else if (effect == 'firing') {
        var sideOffset = (Math.random() * 2 - 1) * effects.FlameRadius;
        var flameX = npc.getX() - Math.sin(angle) * effects.FlameFrontOffset + Math.cos(angle) * sideOffset;
        var flameZ = npc.getZ() + Math.cos(angle) * effects.FlameFrontOffset + Math.sin(angle) * sideOffset;
        world.spawnParticle(effects.FlameParticle, flameX, openingY, flameZ, 0.15, 0.12, 0.15, 0.01, 6);
        world.spawnParticle(effects.SmokeParticle, x, ventY, z, 0.03, 0.05, 0.03, 0.01, 2);
    } else if (effect == 'cooling' || effect == 'ready') {
        world.spawnParticle(effects.SmokeParticle, x, ventY, z, 0.03, 0.05, 0.03, 0.01, effect == 'ready' ? 4 : 1);
    }
}
