load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_loot_tables.js');

var REGION_PROCESSING_CONFIG = loadJson('world/customnpcs/scripts/ecmascript/modules/regionProcessing/config.json');
var REGION_PROCESSING_PROFILE = 'region_processing_profile';
var REGION_PROCESSING_REGION = 'region_processing_region';
var REGION_PROCESSING_TOOL_TAG = 'region_processing_tool';
var REGION_PROCESSING_ADMIN_CARD = 'mts:ivv.idcard_seagull';

function interact(event) {
    var npc = event.npc;
    var player = event.player;
    var data = npc.getStoreddata();
    var held = player.getMainhandItem();
    var offhand = player.getOffhandItem();

    if (offhand && !offhand.isEmpty() && offhand.getName() == REGION_PROCESSING_ADMIN_CARD) {
        region_processing_admin(npc, player, held);
        return;
    }
    if (!data.has(REGION_PROCESSING_PROFILE) || !data.has(REGION_PROCESSING_REGION)) {
        tellPlayer(player, '&cThis shaping yard is not configured. Please contact staff.');
        return;
    }

    var region = String(data.get(REGION_PROCESSING_REGION));
    var permissionId = 'regions.' + region;
    var permission = loadPermissionData(permissionId);
    if (!permission || !permission.meta || !permission.meta._regionActive
        || (!permission.meta._regionAllInteract && !playerHasPermission(player, permissionId))) {
        tellPlayer(player, '&cYou do not have permission to use this yard.');
        return;
    }
    if (!held || held.isEmpty()) {
        tellPlayer(player, '&eUse a marked shaping tool on this yard.');
        return;
    }

    var profile = REGION_PROCESSING_CONFIG.RegionProfiles[String(data.get(REGION_PROCESSING_PROFILE))];
    var recipeId = String(held.copy().getNbt().getString(REGION_PROCESSING_TOOL_TAG));
    if (profile.AllowedRecipes.indexOf(recipeId) == -1) {
        tellPlayer(player, '&cThis tool cannot be used in this yard.');
        return;
    }
    var recipe = REGION_PROCESSING_CONFIG.Recipes[recipeId];
    if (held.getName() != recipe.Tool.Item) {
        tellPlayer(player, '&cThis tool cannot be used in this yard.');
        return;
    }

    var regionData = loadRegionData(region);
    var world = npc.getWorld();
    var damage = held.getItemDamage();
    var limit = Math.floor((recipe.Tool.MaxDamage - damage) / recipe.Tool.DamagePerBlock);
    var positions = [];
    var seen = {};
    for (var i = 0; i < regionData.positions.length && positions.length < limit; i++) {
        var box = regionData.positions[i];
        var a = box.xyz1;
        var b = box.xyz2;
        for (var x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]) && positions.length < limit; x++) {
            for (var y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]) && positions.length < limit; y++) {
                for (var z = Math.min(a[2], b[2]); z <= Math.max(a[2], b[2]) && positions.length < limit; z++) {
                    var key = x + ',' + y + ',' + z;
                    if (seen[key]) continue;
                    var block = world.getBlock(x, y, z);
                    if (block.getName() == recipe.Input.Block && block.getMetadata() == recipe.Input.Damage) {
                        seen[key] = true;
                        positions.push([x, y, z]);
                    }
                }
            }
        }
    }
    if (positions.length == 0) {
        tellPlayer(player, '&eThere are no blocks to process, or this tool is worn out.');
        return;
    }

    for (var i = 0; i < positions.length; i++) {
        var pos = positions[i];
        var pull = prepareLootTablePull(recipe.OutputLootTable, player);
        if (!commitLootTablePull(pull)) throw new Error('Failed to commit region processing loot.');

        world.setBlock(pos[0], pos[1], pos[2], 'minecraft:air', 0);
        npc.executeCommand('/particle blockcrack ' + (pos[0] + 0.5) + ' ' + (pos[1] + 0.5) + ' ' + (pos[2] + 0.5)
            + ' 0.3 0.3 0.3 0.1 12 normal @a ' + (recipe.Input.ParticleBlockId | (recipe.Input.Damage << 12)));

        var grouped = {};
        for (var j = 0; j < pull.loot.length; j++) {
            var entry = pull.loot[j];
            var count = entry.count;
            entry.count = 1;
            var key = JSON.stringify(entry);
            if (!grouped[key]) grouped[key] = { item: entry, count: 0 };
            grouped[key].count += count;
        }
        var keys = Object.keys(grouped);
        for (var j = 0; j < keys.length; j++) {
            var result = grouped[keys[j]];
            var item = generateItemStackFromLootEntry(result.item, world, player);
            var remaining = result.count;
            while (remaining > 0) {
                var stack = item.copy();
                var count = Math.min(item.getMaxStackSize(), remaining);
                stack.setStackSize(count);
                var drop = npc.dropItem(stack);
                drop.setPosition(pos[0] + 0.5, pos[1] + 0.5, pos[2] + 0.5);
                drop.setMotionX(0);
                drop.setMotionY(0);
                drop.setMotionZ(0);
                remaining -= count;
            }
        }
    }

    var tool = held.copy();
    damage += positions.length * recipe.Tool.DamagePerBlock;
    if (damage >= recipe.Tool.MaxDamage) {
        player.setMainhandItem(world.createItem('minecraft:air', 0, 1));
    } else {
        tool.setItemDamage(damage);
        player.setMainhandItem(tool);
    }

    tellPlayer(player, '&aProcessed ' + positions.length + ' block(s) into ' + recipe.DisplayName + '.');
}

function region_processing_admin(npc, player, held) {
    var data = npc.getStoreddata();
    var world = npc.getWorld();
    var adminItems = REGION_PROCESSING_CONFIG.AdminItems;
    if (!held || held.isEmpty()) {
        var adminKeys = Object.keys(adminItems);
        for (var i = 0; i < adminKeys.length; i++) {
            var definition = adminItems[adminKeys[i]];
            var item = world.createItem(definition.Item, 0, 1);
            item.setCustomName(ccs(definition.Name));
            item.setLore([ccs(definition.Description)]);
            if (!player.giveItem(item)) player.dropItem(item);
        }
        var recipeIds = Object.keys(REGION_PROCESSING_CONFIG.Recipes);
        for (var i = 0; i < recipeIds.length; i++) {
            var id = recipeIds[i];
            var recipe = REGION_PROCESSING_CONFIG.Recipes[id];
            var tool = world.createItem(recipe.Tool.Item, 0, 1);
            tool = setNbtToItemStack(tool, API.stringToNbt('{' + REGION_PROCESSING_TOOL_TAG + ':"' + id + '"}'), world);
            tool.setCustomName(ccs('&b' + recipe.DisplayName + ' Tool'));
            if (!player.giveItem(tool)) player.dropItem(tool);
        }
        tellPlayer(player, '&aGiven the region processing tools.');
        return;
    }
    if (held.getName() == adminItems.region.Item) {
        var region = getRegionAtEntity(npc);
        if (!region) {
            tellPlayer(player, '&cNo region found at this slime.');
            return;
        }
        syncRegionPermission(region, loadRegionData(region));
        data.put(REGION_PROCESSING_REGION, region);
        tellPlayer(player, '&aLinked to region: &e' + region);
        return;
    }
    if (held.getName() == 'minecraft:barrier') {
        data.remove(REGION_PROCESSING_PROFILE);
        tellPlayer(player, '&aCleared the region processing profile.');
        return;
    }
    if (held.getName() != adminItems.profile.Item) {
        tellPlayer(player, '&cThat item is not a region processing configuration tool.');
        return;
    }
    var profiles = Object.keys(REGION_PROCESSING_CONFIG.RegionProfiles);
    var current = data.has(REGION_PROCESSING_PROFILE) ? profiles.indexOf(String(data.get(REGION_PROCESSING_PROFILE))) : -1;
    var next = profiles[(current + 1) % profiles.length];
    data.put(REGION_PROCESSING_PROFILE, next);
    tellPlayer(player, '&aProfile set to: &e' + REGION_PROCESSING_CONFIG.RegionProfiles[next].DisplayName);
}
