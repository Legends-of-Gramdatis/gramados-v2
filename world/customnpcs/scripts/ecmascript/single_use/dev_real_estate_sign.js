// Creative staff scripted item. Only the signs change, never ownership or money.
// Right-click to preview, confirm on the same board, then click any test sticker
// to clear them all. Sneak-click a block to cancel or restore the original signs.
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region.js');

var WrapperPlayer = Java.type('mcinterface1122.WrapperPlayer');
var PackParser = Java.type('minecrafttransportsimulator.packloading.PackParser');
var PacketEntityColorChange = Java.type('minecrafttransportsimulator.packets.instances.PacketEntityColorChange');
var UUID = Java.type('java.util.UUID');

var SIGN_PREVIEW = 'dev_sale_preview';
var SIGN_TRIAL = 'dev_sale_signs';

function interact(event) {
    var player = event.player;
    if (event.type !== 2 || player.getGamemode() !== 1 || player.getWorld().getDimension().getId() !== 0) return;
    if (!playerHasPermission(player, '__ALL__', false)) return;
    event.setCanceled(true);

    var temp = player.getTempdata(), data = player.getStoreddata();
    var preview = temp.has(SIGN_PREVIEW) && JSON.parse(temp.get(SIGN_PREVIEW));
    temp.remove(SIGN_PREVIEW);
    var block = event.target;
    if (data.has(SIGN_TRIAL)) {
        finishSignTrial(player, block, JSON.parse(data.get(SIGN_TRIAL)));
        return;
    }
    if (player.isSneaking()) return tellPlayer(player, '&7Preview cancelled.');

    var sign = readSign(block, '_for_sale');
    if (!sign) return tellPlayer(player, '&eRight-click a Trin For Sale sign.');
    var regions = getAllRegionEntries();
    var matches = getTopRegionsAtPosition(iposToPos(block.getPos()), regions);
    if (!matches.length) return tellPlayer(player, '&eNo region at this sign.');
    if (matches.length > 1) return tellPlayer(player, '&eMultiple regions share the highest priority here.');

    var region = matches[0], name = region.name, owner = region.data.owner;
    var price = getRegionPrice(name), id = sign.getString('uniqueUUID');
    var available = isRegionForSale(name);
    if (available && preview && preview.id === id && preview.name === name &&
        preview.price === price && preview.owner === owner && Date.now() < preview.expires) {
        var signs = collectSaleSigns(region, regions);
        data.put(SIGN_TRIAL, JSON.stringify({ signs: signs, cleared: false }));
        Object.keys(signs).forEach(function (id) {
            repaintSign(player, id, '_sold2');
        });
        tellPlayer(player, '&a[Test] Purchase simulated. ' + Object.keys(signs).length + ' sign(s) marked Sold.');
        tellPlayer(player, '&eRight-click any of these stickers to remove all of them.');
        return;
    }

    tellPlayer(player, '&6[Test] ' + assembleRegionAddress(parseRegionName(name)));
    DisplayRegionDataInfo(player, { name: name, owner: owner });
    if (!available) return;
    temp.put(SIGN_PREVIEW, JSON.stringify({ id: id, name: name, owner: owner, price: price, expires: Date.now() + 15000 }));
    tellPlayer(player, '&eRight-click this sign again within 15 seconds to confirm the simulated purchase. No money changes hands.');
}

function readSign(block, variant) {
    if (block.getName() !== 'mts:decor') return null;
    var nbt = block.getTileEntityNBT();
    if (nbt.getString('packID') === 'iv_tdp_signage' && nbt.getString('systemName') === 'real_estate_sign'
        && nbt.getString('subName') === variant) return nbt;
    return null;
}

// Scan once on confirmation. Overlapping cuboids can contain the same board.
function collectSaleSigns(region, regions) {
    var signs = {};
    region.data.positions.forEach(function (sub) {
        if (!sub.xyz1 || !sub.xyz2) return;
        var box = orderPositions.apply(null, sub.xyz1.concat(sub.xyz2));
        for (var x = box.x1; x <= box.x2; x++) {
            for (var y = box.y1; y <= box.y2; y++) {
                for (var z = box.z1; z <= box.z2; z++) {
                    var nbt = readSign(world.getBlock(x, y, z), '_for_sale');
                    if (!nbt) continue;
                    var matches = getTopRegionsAtPosition({ x: x, y: y, z: z }, regions);
                    if (matches.length === 1 && matches[0].name === region.name) {
                        signs[nbt.getString('uniqueUUID')] = nbt.toJsonString();
                    }
                }
            }
        }
    });
    return signs;
}

// TODO #197: Switch to block.wrapped.setSubName(variant) after the next modpack update.
// The server-side paint gun handler updates the tile and broadcasts its variant.
function repaintSign(player, id, variant) {
    var painter = WrapperPlayer.getWrapperFor(player.getMCEntity());
    var mtsWorld = painter.getWorld();
    var sign = mtsWorld.getEntity(UUID.fromString(id));
    var item = PackParser.getItem('iv_tdp_signage', 'real_estate_sign', variant);
    new PacketEntityColorChange(sign, painter, item, 0).handle(mtsWorld);
}

function finishSignTrial(player, block, trial) {
    var restore = player.isSneaking(), data = player.getStoreddata();
    var clicked = readSign(block, '_sold2');
    if (!restore && (trial.cleared || !clicked || !trial.signs[clicked.getString('uniqueUUID')])) {
        return tellPlayer(player, '&eSneak-click a block to restore your original signs.');
    }

    Object.keys(trial.signs).forEach(function (id) {
        var nbt = API.stringToNbt(trial.signs[id]);
        var x = nbt.getInteger('x'), y = nbt.getInteger('y'), z = nbt.getInteger('z');
        var current = world.getBlock(x, y, z);
        var sold = readSign(current, '_sold2');
        var ours = sold && sold.getString('uniqueUUID') === id;
        if (restore) {
            if (ours) {
                repaintSign(player, id, '_for_sale');
            } else if (current.isAir()) {
                world.setBlock(x, y, z, 'mts:decor', 0);
                world.getBlock(x, y, z).setTileEntityNBT(nbt);
            } else {
                tellPlayer(player, '&eOccupied at ' + [x, y, z].join(' ') + '. Sign kept for retry.');
                return;
            }
            delete trial.signs[id];
        } else if (ours) {
            world.setBlock(x, y, z, 'minecraft:air', 0);
        }
    });

    if (restore && !Object.keys(trial.signs).length) {
        data.remove(SIGN_TRIAL);
        return tellPlayer(player, '&aOriginal signs restored.');
    }
    trial.cleared = true;
    data.put(SIGN_TRIAL, JSON.stringify(trial));
    if (!restore) tellPlayer(player, '&aSold signs cleared. &eSneak-click a block to restore the originals.');
}
