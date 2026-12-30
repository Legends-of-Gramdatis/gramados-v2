// Staff scripted item. Mark two opposite corners on the ground, then the trunk.
// Sneak-click the same trunk to confirm the preview. Sneak-click elsewhere to reset.
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_farm_fruits.js');
load('world/customnpcs/scripts/ecmascript/modules/grafting/citrus.js');

function interact(event) {
    var player = event.player, world = player.getWorld();
    if (player.getGamemode() !== 1 || player.getOffhandItem().getName() !== 'mts:ivv.idcard_seagull'
        || world.getDimension().getId() !== 0) return;
    event.setCanceled(true);
    var temp = player.getTempdata(), key = 'citrus_top_capture';
    var selection = temp.has(key) ? JSON.parse(temp.get(key)) : {};
    if (player.isSneaking()) {
        temp.remove(key);
        var origin = selection.tree && event.type === 2 && citrusTrunkTop(world, event.target, selection.tree);
        if (origin && origin.x === selection.top.x && origin.y === selection.top.y && origin.z === selection.top.z) {
            saveJson(selection.tree, CITRUS_TREE_PATH);
            tellPlayer(player, '&aSaved ' + selection.tree.offsets.length + ' fruit offsets to ' + CITRUS_TREE_PATH);
        } else tellPlayer(player, '&eCitrus selection cleared.');
        return;
    }
    if (event.type !== 2) return;
    var pos = iposToPos(event.target.getPos());
    if (!selection.first) {
        selection.first = pos;
        tellPlayer(player, '&eSelect the opposite ground corner around one tree.');
    } else if (!selection.last) {
        if (Math.abs(pos.x - selection.first.x) > 8 || Math.abs(pos.z - selection.first.z) > 8) {
            tellPlayer(player, '&cSelect at most 9 x 9 blocks.');
            return;
        }
        selection.last = pos;
        tellPlayer(player, '&eClick the trunk to preview.');
    } else {
        temp.remove(key);
        var tree = {anchor: 'top_log', trunk: String(event.target.getName()), meta: event.target.getMetadata(), offsets: []};
        var top = citrusTrunkTop(world, event.target, tree);
        var a = selection.first, b = selection.last;
        var fruits = citrusFruitBlocks(loadJson(SAPLING_TO_TREE_JSON_PATH));
        if (!isWithinAABB(top, [a.x, 0, a.z], [b.x, 255, b.z]) || fruits.indexOf(tree.trunk) !== -1) {
            tellPlayer(player, '&cInvalid trunk. Start again with the first corner.');
            return;
        }
        var species = null;
        var minY = Math.max(0, top.y - 6), maxY = Math.min(255, top.y + 6);
        for (var x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) {
            for (var z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++) {
                for (var y = minY; y <= maxY; y++) {
                    var block = world.getBlock(x, y, z), id = String(block.getName());
                    if (id === tree.trunk && block.getMetadata() === tree.meta && (x !== top.x || z !== top.z)) {
                        tellPlayer(player, '&cFound another trunk. Select a single tree and try again.');
                        return;
                    }
                    if (fruits.indexOf(id) < 0) continue;
                    if (species && id !== species) {
                        tellPlayer(player, '&cFound mixed citrus. Select a single tree and try again.');
                        return;
                    }
                    species = id;
                    tree.offsets.push([x - top.x, y - top.y, z - top.z]);
                    world.spawnParticle('happyVillager', x + 0.5, y + 0.5, z + 0.5, 0.1, 0.1, 0.1, 0, 6);
                }
            }
        }
        if (!tree.offsets.length || !citrusMatch(world, top, tree.offsets, fruits)) {
            tellPlayer(player, '&cMissing or ambiguous fruit layout. Select a single tree and try again.');
            return;
        }
        selection.top = top;
        selection.tree = tree;
        tellPlayer(player, '&e' + tree.offsets.length + ' fruits on ' + tree.trunk +
            '. Sneak-click the same trunk to save or elsewhere to reset.');
    }
    temp.put(key, JSON.stringify(selection));
}
