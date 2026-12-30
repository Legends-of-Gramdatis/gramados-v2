// Loaded by the modifiers player tab and the one-time tree recorder.
// Both load utils_farm_fruits.js for the HarvestCraft mapping.
var CITRUS_TREE_PATH = 'world/customnpcs/scripts/data/citrus_tree.json';
var CITRUS_SAPLINGS = [
    'harvestcraft:lemon_sapling', 'harvestcraft:lime_sapling',
    'harvestcraft:orange_sapling', 'harvestcraft:grapefruit_sapling'
];

function citrusFruitBlocks() {
    var trees = loadJson(SAPLING_TO_TREE_JSON_PATH);
    return CITRUS_SAPLINGS.map(function(id) { return trees[id].fruit_block.block; });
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
            p.stage = block.getMetadata();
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

// Resolve protection once per graft instead of reading every region for each fruit.
// Every point must belong to a field in the same winning region. Reject ties.
function citrusFieldAccess(player, points) {
    var names = getAllRegions(), winners = [];
    var xs = points.map(function(p) { return p.x; });
    var zs = points.map(function(p) { return p.z; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minZ = Math.min.apply(null, zs), maxZ = Math.max.apply(null, zs);
    for (var i = 0; i < names.length; i++) {
        var region = loadRegionData(names[i]);
        if (!region || !region.positions) continue;
        var priority = Number(region.priority) || 0;
        for (var k = 0; k < region.positions.length; k++) {
            var sub = region.positions[k], a = sub.xyz1, b = sub.xyz2;
            if (!a || !b) continue;
            if (Math.max(a[0], b[0]) < minX || Math.min(a[0], b[0]) > maxX ||
                Math.max(a[2], b[2]) < minZ || Math.min(a[2], b[2]) > maxZ) continue;
            for (var j = 0; j < points.length; j++) {
                if (!isWithinAABB(points[j], a, b)) continue;
                var best = winners[j];
                if (!best || priority > best.priority) {
                    winners[j] = {priority: priority, region: region, field: sub.type === 'field'};
                } else if (priority === best.priority) {
                    if (region !== best.region) best.tied = true;
                    else if (sub.type === 'field') best.field = true;
                }
            }
        }
    }
    for (var n = 0; n < points.length; n++) {
        if (!winners[n] || winners[n].tied || !winners[n].field || winners[n].region !== winners[0].region) return false;
    }
    var plot = winners[0].region, name = String(player.getName());
    return !!plot.owner && (plot.owner === name || (plot.trusted || []).indexOf(name) !== -1);
}

function citrusReplace(world, match, target) {
    var points = match.points;
    try {
        for (var i = 0; i < points.length; i++) {
            var p = points[i];
            world.setBlock(p.x, p.y, p.z, target, 0);
        }
        // CustomNPCs setBlock has no success return value.
        for (var j = 0; j < points.length; j++) {
            var q = points[j], block = world.getBlock(q.x, q.y, q.z);
            if (block.getName() != target || block.getMetadata() !== 0) throw new Error('Fruit placement failed');
        }
        return true;
    } catch (error) {
        for (var k = 0; k < points.length; k++) {
            var old = points[k];
            world.setBlock(old.x, old.y, old.z, match.source, old.stage);
        }
        return false;
    }
}

function isOrchardGrafter(item) {
    if (item.isEmpty()) return false;
    var id = String(item.getName());
    return (id === 'forestry:grafter' || id === 'forestry:grafter_proven')
        && item.copy().getNbt().getBoolean('orchard_grafter');
}

function isCitrusCutting(item) {
    return !item.isEmpty() && CITRUS_SAPLINGS.indexOf(String(item.getName())) !== -1
        && item.copy().getNbt().getBoolean('grafting_cutting');
}

function graftCitrus(player, block, tool, cutting) {
    var world = player.getWorld();
    if (world.getDimension().getId() !== 0) return;
    if (!checkFileExists(CITRUS_TREE_PATH)) {
        tellPlayer(player, '&cThe citrus tree template has not been recorded yet.');
        return;
    }
    var tree = loadJson(CITRUS_TREE_PATH);
    if (!tree) return;
    if (tree.anchor !== 'top_log') {
        return tellPlayer(player, '&cStaff must re-record the citrus template using the top log.');
    }
    var top = citrusTrunkTop(world, block, tree);
    if (!top) return tellPlayer(player, '&eUse the grafter on the trunk.');
    var fruits = citrusFruitBlocks();
    var target = fruits[CITRUS_SAPLINGS.indexOf(String(cutting.getName()))];
    var match = citrusMatch(world, top, tree.offsets, fruits);
    if (!match) return tellPlayer(player, '&cUnable to identify one complete citrus tree.');
    if (target === match.source) return tellPlayer(player, '&eThis tree already grows that fruit.');
    if (!citrusFieldAccess(player, [top, iposToPos(block.getPos())].concat(match.points))) {
        return tellPlayer(player, '&cYou need access to the whole tree in one orchard field.');
    }
    if (!citrusReplace(world, match, target)) {
        return tellPlayer(player, '&cGraft failed. No cutting or durability used.');
    }
    var remaining = cutting.getStackSize() - 1;
    if (remaining) cutting.setStackSize(remaining);
    player.setOffhandItem(remaining ? cutting : null);
    var damage = tool.getItemDamage() + 1;
    if (damage > tool.getMaxItemDamage()) player.setMainhandItem(null);
    else {
        tool.setItemDamage(damage);
        player.setMainhandItem(tool);
    }
    spawnGrowthParticles(world, top.x, top.y, top.z);
    tellPlayer(player, '&aGraft successful. The new fruit will grow naturally.');
}
