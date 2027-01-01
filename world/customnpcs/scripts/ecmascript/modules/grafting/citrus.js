load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_jobs.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_loot_tables_paths.js');

var CITRUS_TREE_PATH = 'world/customnpcs/scripts/data/citrus_tree.json';

function citrusFruitBlocks(trees) {
    var cuttings = loadJson('world/loot_tables/' + _LOOTTABLE_CITRUS_CUTTINGS);
    var fruits = [];
    cuttings.pools.forEach(function(pool) {
        pool.entries.forEach(function(entry) {
            fruits.push(trees[entry.name].fruit_block.block);
        });
    });
    return fruits;
}

// Normalise a click anywhere on the straight trunk to its highest connected log.
function citrusTrunkTop(world, block, tree) {
    if (block.getName() != tree.trunk || block.getMetadata() != tree.meta) return null;
    var pos = iposToPos(block.getPos());
    while (pos.y < 255) {
        var above = world.getBlock(pos.x, pos.y + 1, pos.z);
        if (above.getName() != tree.trunk || above.getMetadata() != tree.meta) break;
        pos.y++;
    }
    return pos;
}

// A symmetric tree may match several rotations, but must give one set of blocks.
function citrusMatch(world, top, offsets, fruits) {
    var match = null;
    for (var turn = 0; turn < 4; turn++) {
        var points = [], source = null;
        for (var i = 0; i < offsets.length; i++) {
            var d = offsets[i];
            var p = {x: top.x + d[0], y: top.y + d[1], z: top.z + d[2]};
            if (p.y < 0 || p.y > 255) break;
            var block = world.getBlock(p.x, p.y, p.z);
            var id = String(block.getName());
            if (fruits.indexOf(id) < 0 || (source && source !== id)) break;
            source = id;
            points.push(p);
        }
        if (points.length && points.length === offsets.length) {
            var key = points.map(function(p) { return [p.x, p.y, p.z].join(','); }).sort().join(';');
            if (match && match.key !== key) return null;
            match = {key: key, source: source, points: points};
        }
        offsets = offsets.map(function(d) { return [-d[2], d[1], d[0]]; });
    }
    return match;
}

function citrusFieldAccess(player, points) {
    var regions = getAllRegionEntries();
    var plot;
    for (var i = 0; i < points.length; i++) {
        var pos = points[i], matches = getTopRegionsAtPosition(pos, regions);
        if (matches.length !== 1 || (plot && matches[0] !== plot)) return false;
        plot = matches[0];
        if (!plot.data.positions.some(function(sub) {
            return sub.type === 'field' && isWithinAABB(pos, sub.xyz1, sub.xyz2);
        })) return false;
    }
    return canPlayerInteractInRegion(player, plot.name, plot.data);
}

function isOrchardGrafter(item) {
    return !item.isEmpty() && item.copy().getNbt().getBoolean('orchard_grafter')
        && isItemInLootTable(_LOOTTABLE_ORCHARD_GRAFTERS, String(item.getName()));
}

function isCitrusCutting(item) {
    return !item.isEmpty() && item.copy().getNbt().getBoolean('grafting_cutting')
        && isItemInLootTable(_LOOTTABLE_CITRUS_CUTTINGS, String(item.getName()));
}

function graftCitrus(player, block, tool, cutting) {
    var world = player.getWorld();
    if (world.getDimension().getId() !== 0) return;
    var tree = loadJson(CITRUS_TREE_PATH);
    var top = citrusTrunkTop(world, block, tree);
    if (!top) return tellPlayer(player, '&eUse the grafter on the trunk.');
    var trees = loadJson(SAPLING_TO_TREE_JSON_PATH);
    var target = trees[cutting.getName()].fruit_block.block;
    var match = citrusMatch(world, top, tree.offsets, citrusFruitBlocks(trees));
    if (!match) return tellPlayer(player, '&cUnable to identify one complete citrus tree.');
    if (target === match.source) return tellPlayer(player, '&eThis tree already grows that fruit.');
    if (!citrusFieldAccess(player, [top, iposToPos(block.getPos())].concat(match.points))) {
        return tellPlayer(player, '&cYou need access to the whole tree in one orchard field.');
    }
    match.points.forEach(function(p) {
        world.setBlock(p.x, p.y, p.z, target, 0);
    });
    var remaining = cutting.getStackSize() - 1;
    if (remaining) cutting.setStackSize(remaining);
    player.setOffhandItem(remaining ? cutting : null);
    var damage = tool.getItemDamage() + 1;
    if (damage > tool.getMaxItemDamage()) player.setMainhandItem(null);
    else {
        tool.setItemDamage(damage);
        player.setMainhandItem(tool);
    }
    if (playerHasJobWithTag(player, 'Farmer_Fruits')) {
        recordTagProgress(player, 'Farmer_Fruits', {citrus_grafts: 1});
    }
    spawnGrowthParticles(world, top.x, top.y, top.z);
    player.playSound('chisel:chisel.wood', 1, 1);
    tellPlayer(player, '&aGraft successful. The new fruit will grow naturally.');
}
