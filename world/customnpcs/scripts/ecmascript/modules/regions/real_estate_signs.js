// Loaded by CustomServerTools. Only staff-registered Trin boards can sell a region.
var SALE_PREVIEW = 'region_sale_preview';
var SALE_SIGN_ITEM = 'mts:iv_tdp_signage.real_estate_sign_for_sale';

function readSaleSign(block) {
    if (block.getName() !== 'mts:decor') return null;
    var nbt = block.getTileEntityNBT();
    if (nbt.getString('packID') !== 'iv_tdp_signage' || nbt.getString('systemName') !== 'real_estate_sign') return null;
    var variant = nbt.getString('subName');
    return variant === '_for_sale' || variant === '_sold2' ? nbt : null;
}

function saleSignRegion(pos, regions) {
    var matches = getTopRegionsAtPosition(pos, regions);
    return matches.length === 1 ? matches[0] : null;
}

// Scan only on staff request. UUIDs deduplicate boards in overlapping cuboids.
function registerSaleSigns(player, args, data) {
    var region = new Region(args.name).init(data);
    if (!isRegionForSale(region.name)) return tellPlayer(player, '&eList the property for sale first.');
    var regions = getAllRegionEntries(), signs = {};
    region.data.positions.forEach(function (sub) {
        if (!sub.xyz1 || !sub.xyz2) return;
        var box = orderPositions.apply(null, sub.xyz1.concat(sub.xyz2));
        for (var x = box.x1; x <= box.x2; x++) {
            for (var y = box.y1; y <= box.y2; y++) {
                for (var z = box.z1; z <= box.z2; z++) {
                    var nbt = readSaleSign(world.getBlock(x, y, z));
                    if (!nbt || nbt.getString('subName') !== '_for_sale') continue;
                    var match = saleSignRegion({x: x, y: y, z: z}, regions);
                    if (match && match.name === region.name) signs[nbt.getString('uniqueUUID')] = nbt.toJsonString();
                }
            }
        }
    });
    region.data.saleSigns = signs;
    region.save(data);
    tellPlayer(player, '&aRegistered ' + Object.keys(signs).length + ' sale sign(s) for ' + region.name + '.');
}

// TODO #197: Switch to block.wrapped.setSubName(variant) after the next modpack update.
function repaintSaleSign(block, nbt, variant) {
    var mts = Java.type('mcinterface1122.WrapperWorld').getWrapperFor(world.getMCWorld());
    var sign = mts.getEntity(Java.type('java.util.UUID').fromString(nbt.getString('uniqueUUID')));
    // Newly loaded chunks hold saved NBT until the first MTS tile update.
    if (!sign) {
        nbt.setString('subName', variant);
        block.setTileEntityNBT(nbt);
        return;
    }
    // Send the paint packet to clients only. Its server handler charges survival players.
    sign.updateSubDefinition(variant);
    sign.hasChanged = true;
    var WrapperPlayer = Java.type('mcinterface1122.WrapperPlayer');
    var ColorChange = Java.type('minecrafttransportsimulator.packets.instances.PacketEntityColorChange');
    var packets = Java.type('minecrafttransportsimulator.mcinterface.InterfaceManager').packetInterface;
    var players = world.getAllPlayers();
    for (var i = 0; i < players.length; i++) {
        var viewer = WrapperPlayer.getWrapperFor(players[i].getMCEntity());
        packets.sendToPlayer(new ColorChange(sign, viewer, sign.cachedItem, 0), viewer);
    }
}

function updateSaleSigns(region, purchased) {
    var signs = region.data.saleSigns;
    if (!signs) return;
    var regions = getAllRegionEntries();
    var listed = region.data.forSale && region.data.saleType === 'buy';
    var variant = purchased ? '_sold2' : '_for_sale';
    Object.keys(signs).forEach(function (id) {
        var saved = API.stringToNbt(signs[id]);
        var x = saved.getInteger('x'), y = saved.getInteger('y'), z = saved.getInteger('z');
        var match = saleSignRegion({x: x, y: y, z: z}, regions);
        if (!match || match.name !== region.name) return;
        var block = world.getBlock(x, y, z);
        if (listed && block.isAir()) {
            world.setBlock(x, y, z, 'mts:decor', 0);
            world.getBlock(x, y, z).setTileEntityNBT(saved);
            return;
        }
        var nbt = readSaleSign(block);
        if (!nbt || nbt.getString('uniqueUUID') !== id) return;
        if (!listed && !purchased) world.setBlock(x, y, z, 'minecraft:air', 0);
        else if (nbt.getString('subName') !== variant) repaintSaleSign(block, nbt, variant);
    });
}

function managedSaleSign(block) {
    var nbt = readSaleSign(block);
    if (!nbt) return null;
    var region = saleSignRegion(iposToPos(block.getPos()), getAllRegionEntries());
    var id = nbt.getString('uniqueUUID');
    if (!region || !region.data.saleSigns || !region.data.saleSigns[id]) return null;
    return {region: region, id: id, sold: nbt.getString('subName') === '_sold2'};
}

function handleSaleSignBreak(e) {
    var sign = managedSaleSign(e.block);
    if (!sign) return;
    if (!playerHasPermission(e.player, 'region.setOwner')) {
        e.setCanceled(true);
        return tellPlayer(e.player, '&eOnly staff can break a registered sign.');
    }
    delete sign.region.data.saleSigns[sign.id];
    saveRegionData(sign.region.name, sign.region.data);
}

function handleRealEstateSign(e) {
    if (e.type !== 2 || e.player.getWorld().getDimension().getId() !== 0) return;
    var player = e.player, main = player.getMainhandItem(), off = player.getOffhandItem();
    if (((main && main.getName() === SALE_SIGN_ITEM) || (off && off.getName() === SALE_SIGN_ITEM))
        && !playerHasPermission(player, 'region.setOwner')) {
        e.setCanceled(true);
        return tellPlayer(player, '&cOnly staff can place sale signs.');
    }
    var sign = managedSaleSign(e.target);
    if (!sign) return;
    e.setCanceled(true);

    // Ignore duplicate hand events and held right-click repeats.
    var temp = player.getTempdata(), tick = world.getTotalTime();
    var last = temp.get('region_sign_click');
    temp.put('region_sign_click', tick);
    if (last != null && tick - last <= 4) return;

    var region = sign.region, name = region.name, owner = region.data.owner;
    var preview = temp.has(SALE_PREVIEW) && JSON.parse(temp.get(SALE_PREVIEW));
    temp.remove(SALE_PREVIEW);
    if (sign.sold) {
        if (owner !== player.getName() || region.data.forSale) return tellPlayer(player, '&eThis property has been sold.');
        updateSaleSigns(region);
        return tellPlayer(player, '&aSold signs removed.');
    }
    if (!isRegionForSale(name)) return tellPlayer(player, '&eThis property is not for sale.');
    var price = getRegionPrice(name);
    if (owner !== player.getName() && preview && preview.id === sign.id && preview.name === name &&
        preview.price === price && preview.owner === owner && Date.now() < preview.expires) {
        var bought = executeXCommand('!region buy ' + name, player, true, getDiskHandler());
        return player.playSound(bought ? 'minecraft:ui.toast.challenge_complete' : 'minecraft:block.glass.break', 1, 1);
    }

    tellPlayer(player, assembleRegionAddress(parseRegionName(name)));
    DisplayRegionDataInfo(player, {name: name, owner: owner});
    player.playSound('minecraft:entity.experience_orb.pickup', 1, 1);
    if (owner === player.getName()) return;
    var lock = regionPurchaseLock(player, region.data);
    if (lock) return tellPlayer(player, lock);
    temp.put(SALE_PREVIEW, JSON.stringify({id: sign.id, name: name, owner: owner, price: price, expires: Date.now() + 15000}));
    tellPlayer(player, '&eRight-click this sign again within 15 seconds to buy for &r:money:&e' + getAmountCoin(price) + '.');
}
