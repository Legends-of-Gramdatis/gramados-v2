// Run from the repository root with node scripts_backend/tests/citrus.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = 'world/customnpcs/scripts/ecmascript/';
const files = {}, blocks = {}, temp = new Map(), messages = [];
let regions = {}, skipWrite = false;
function item(id, marker, count = 1, damage = 0, live = true) {
    return {
        getName: () => id, isEmpty: () => !id, getStackSize: () => count,
        getItemDamage: () => damage, getMaxItemDamage: () => id === 'forestry:grafter' ? 9 : 149,
        copy: () => item(id, marker, count, damage, false),
        getNbt() { assert(!live); return {getBoolean: k => k === marker}; },
        getItemNbt() { assert(!live); return {has: () => false}; },
        setStackSize(n) { assert(!live); count = n; },
        setItemDamage(n) { assert(!live); damage = n; }
    };
}
const world = {
    getDimension: () => ({getId: () => 0}),
    getBlock(x, y, z) {
        const [id, meta] = blocks[[x,y,z]] || ['minecraft:air', 0];
        return {getName: () => id, getMetadata: () => meta,
            getPos: () => ({getX: () => x, getY: () => y, getZ: () => z})};
    },
    setBlock(x, y, z, id, meta) {
        if (skipWrite && x === 1) { skipWrite = false; return; }
        blocks[[x,y,z]] = [id, meta];
    },
    spawnParticle() {}
};
let main, off, sneak = false;
const player = {
    rayTraceBlock: () => ({getBlock: () => null}),
    getName: () => 'Farmer', getWorld: () => world, isSneaking: () => sneak,
    getGamemode: () => 1, getTempdata: () => ({has: k => temp.has(k), get: k => temp.get(k),
        put: (k,v) => temp.set(k,v), remove: k => temp.delete(k)}),
    getMainhandItem: () => main, getOffhandItem: () => off,
    setMainhandItem: v => main = v || item(), setOffhandItem: v => off = v || item()
};
function tab(script) {
    const ctx = vm.createContext({
        load() {}, Java: {type: () => ({Instance: () => ({executeCommand() {}})})},
        tellPlayer: (_, s) => messages.push(s),
        loadJson: p => files[p] || JSON.parse(fs.readFileSync(p, 'utf8')),
        checkFileExists: p => !!files[p], saveJson: (v, p) => files[p] = JSON.parse(JSON.stringify(v)),
        getAllRegions: () => Object.keys(regions), loadRegionData: k => regions[k],
        isCrateKey: () => false, is_modifier: () => false, is_old_modifier: () => false
    });
    for (const path of ['gramados_utils/utils_maths.js', 'gramados_utils/utils_farm_fruits.js',
        'gramados_utils/utils_item_ownership.js', 'modules/grafting/citrus.js', script]) {
        vm.runInContext(fs.readFileSync(root + path, 'utf8'), ctx, {filename: path});
    }
    return ctx;
}
const recorder = tab('single_use/record_citrus_tree.js');
const engine = tab('modules/modifiers/modifierEngine.js');
function click(tab, x, y, z) {
    let canceled = false;
    tab.interact({player, type: 2, target: world.getBlock(x, y, z),
        isCancelable: () => true, isCanceled: () => canceled, setCanceled: v => canceled = v});
    return canceled;
}
function broken() {
    let canceled = false;
    engine.broken({player, setCanceled: v => canceled = v});
    return canceled;
}
const log = 'minecraft:log', lemon = 'harvestcraft:pamlemon';
const sapling = (species, count) => item('harvestcraft:' + species + '_sapling', 'grafting_cutting', count);
const tool = (id = 'forestry:grafter', damage = 0) => item(id, 'orchard_grafter', 1, damage);
const field = {type: 'field', xyz1: [3,80,3], xyz2: [-3,60,-3]};
const plot = {owner: 'Farmer', priority: 2, positions: [field]};
regions = {plot};
for (const y of [65,66,67]) world.setBlock(0,y,0,log,3);
world.setBlock(-1,67,0,lemon,2);
world.setBlock(1,67,0,lemon,1);
world.setBlock(3,67,0,lemon,2); // adjacent tree
const original = JSON.stringify(blocks);
function refused() {
    const before = JSON.stringify(blocks), a = main, b = off;
    assert(click(engine, 0,66,0));
    assert.equal(JSON.stringify(blocks), before);
    assert.equal(main, a);
    assert.equal(off, b);
}
main = tool(); off = sapling('lime',2);
assert(broken());
refused(); // no template yet
off = item('mts:ivv.idcard_seagull');
click(recorder, 1,64,1);
click(recorder, -1,63,-1);
click(recorder, 0,67,0);
assert(!files[engine.CITRUS_TREE_PATH]);
sneak = true;
click(recorder, 0,65,0);
sneak = false;
assert.deepEqual(files[engine.CITRUS_TREE_PATH], {trunk: log, meta: 3, offsets: [[-1,2,0],[1,2,0]]});
assert.equal(JSON.stringify(blocks), original);
main = item('forestry:grafter'); off = sapling('lime');
assert(!broken());
refused();
main = item(); refused();
main = sapling('lime'); off = item(); refused();
main = item(); off = item('harvestcraft:lemon_sapling');
assert(!click(engine, 0,66,0));
main = tool();
assert(!click(engine, 0,66,0)); // unmarked offhand sapling
main = item('harvestcraft:lemon_sapling'); off = item();
assert(!click(engine, 0,66,0));
main = item('forestry:grafter_proven'); off = item();
assert(!broken() && !click(engine, 0,66,0));
main = tool(); off = sapling('lime');
engine.interact({player, type: 2, isCanceled: () => true}); // another tab denied interaction
assert.equal(JSON.stringify(blocks), original);
off = sapling('lemon'); refused();
off = sapling('lime',2);
regions = {plot: {...plot, owner: 'Other'}}; refused();
regions = {plot: {...plot, owner: null}}; refused();
regions = {plot: {...plot, positions: [{...field, type: 'garden'}]}}; refused();
for (const priority of [2,3]) {
    regions = {plot, other: {priority, positions: [{...field, xyz2: [1,60,-3]}]}};
    refused();
}
regions = {plot};
world.setBlock(1,67,0,'minecraft:air',0); refused();
world.setBlock(1,67,0,'harvestcraft:pamorange',1); refused();
world.setBlock(1,67,0,lemon,1);
skipWrite = true; refused(); // restore stages on failed write
assert(click(engine, 0,67,0));
assert.equal(main.getItemDamage(), 1);
assert.equal(off.getStackSize(), 1);
assert.deepEqual(blocks['1,67,0'], ['harvestcraft:pamlime',0]);
assert.deepEqual(blocks['-1,67,0'], ['harvestcraft:pamlime',0]);
assert.deepEqual(blocks['3,67,0'], [lemon,2]);
regions = {plot: {...plot, owner: 'Other', trusted: ['Farmer']}};
for (const x of [-1,1]) {
    delete blocks[[x,67,0]];
    world.setBlock(0,67,x,lemon,2);
}
for (const [id,max,fruit] of [['forestry:grafter',9,'orange'],['forestry:grafter_proven',149,'grapefruit']]) {
    main = tool(id,max); off = sapling(fruit);
    assert(broken());
    click(engine, 0,65,0);
    assert(main.isEmpty() && off.isEmpty());
    assert.deepEqual(blocks['0,67,1'], ['harvestcraft:pam' + fruit,0]);
}
for (const x of [-1,1]) world.setBlock(x,67,0,lemon,2);
main = tool(); off = sapling('lime');
refused(); // two different matching rotations
console.log('Citrus recording, grafting, NBT, protection and rollback checks passed.');
