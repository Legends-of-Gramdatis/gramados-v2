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
    if (!isRegionForSale(region.data)) return tellPlayer(player, '&eList the property for sale first.');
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
    var listed = getRegionSaleStatus(region.data) === 1;
    var variant = purchased && !listed ? '_sold2' : '_for_sale';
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

    var region = sign.region, name = region.name, owner = getRegionOwnerName(region.data);
    var isOwner = isRegionOwner(player.getName(), region.data);
    var preview = temp.has(SALE_PREVIEW) && JSON.parse(temp.get(SALE_PREVIEW));
    temp.remove(SALE_PREVIEW);
    if (sign.sold) {
        if (!isOwner || getRegionSaleStatus(region.data) > 0) return tellPlayer(player, '&eThis property has been sold.');
        updateSaleSigns(region);
        return tellPlayer(player, '&aSold signs removed.');
    }
    var data = region.data;
    if (getRegionSaleStatus(data) !== 1) return tellPlayer(player, '&eThis property is not for sale.');
    var parents = isRegionExtension(data) && !data.attachedTo ? eligibleParents(player, data) : [];
    var price = data.salePrice;
    if (!isOwner && !data.attachedTo && preview && preview.id === sign.id && preview.name === name &&
        preview.price === price && preview.owner === owner && Date.now() < preview.expires &&
        preview.job === data.requiresJob && preview.required === data.requiresRegion &&
        (!isRegionExtension(data) || parents.indexOf(preview.parent) !== -1)) {
        var cmd = '!region buy ' + name + (preview.parent ? ' ' + preview.parent : '');
        var bought = executeXCommand(cmd, player, true, getDiskHandler());
        return player.playSound(bought ? 'minecraft:ui.toast.challenge_complete' : 'minecraft:block.glass.break', 1, 1);
    }

    player.playSound('minecraft:entity.experience_orb.pickup', 1, 1);
    tellPlayer(player, regionAddress(name));
    if (data.attachedTo || (isRegionExtension(data) && !parents.length)) {
        return showExtensionRequirement(player, data);
    }
    if (!isRegionExtension(data)) showExtensionCount(player, name);
    if (owner) tellPlayer(player, '&7Seller &e' + owner);
    tellPlayer(player, '&7Price &r:money:&e' + getAmountCoin(price));
    if (isOwner) return;
    var quote = {id: sign.id, name: name, owner: owner, price: price, job: data.requiresJob,
        required: data.requiresRegion, expires: Date.now() + 15000};
    if (parents.length > 1) return chooseExtensionParent(player, quote, parents);
    quote.parent = parents[0];
    if (quote.parent) tellPlayer(player, '&7Extension of ' + regionAddress(quote.parent));
    temp.put(SALE_PREVIEW, JSON.stringify(quote));
    tellPlayer(player, '&eRight-click this sign again within 15 seconds to buy.');
}

function showExtensionRequirement(player, data) {
    var parent = data.attachedTo || data.requiresRegion;
    if (parent) {
        tellPlayer(player, (data.attachedTo ? '&eThis plot will be released when the main property sells. Visit ' :
            '&cYou must own ') + regionAddress(parent) + (data.attachedTo ? '&e to view its sale sign.' : '&c to buy this extension.'));
        return;
    }
    tellPlayer(player, '&eYou need the ' + getJobDisplayTitle(data.requiresJob) + ' job and ownership of one of these properties.');
    jobParents(data.requiresJob).forEach(function (name) { tellPlayer(player, regionAddress(name)); });
}

function showExtensionCount(player, name) {
    var dedicated = 0, shared = 0, jobs = {};
    getAllRegionEntries().forEach(function (plot) {
        var data = plot.data;
        if (data.attachedTo !== name && (!isRegionExtension(data) || !isRegionForSale(data))) return;
        if (data.requiresRegion === name) dedicated++;
        if (data.requiresJob) {
            var id = data.requiresJob;
            if (!(id in jobs)) jobs[id] = jobParents(id).indexOf(name) !== -1;
            if (jobs[id]) shared++;
        }
    });
    if (dedicated || shared) tellPlayer(player, '&7Optional extensions after purchase &b' + dedicated +
        ' dedicated' + (shared ? ' &7and &b' + shared + ' shared through jobs' : '') + '&7. Priced separately.');
}

// Keep long region IDs out of clickable commands. The buy command checks ownership again.
function chooseExtensionParent(player, quote, parents) {
    quote.options = parents;
    player.getTempdata().put(SALE_PREVIEW, JSON.stringify(quote));
    tellPlayer(player, '&eChoose the property to attach this extension to.');
    parents.forEach(function (name, i) {
        tellPlayer(player, '&a[Select]{run_command:!region chooseParent ' + quote.expires + ' ' + i + '}&r ' + regionAddress(name));
    });
}

function selectExtensionParent(player, args) {
    var temp = player.getTempdata();
    var quote = temp.has(SALE_PREVIEW) && JSON.parse(temp.get(SALE_PREVIEW));
    if (!quote || !quote.options || quote.expires !== Number(args.stamp) || Date.now() >= quote.expires ||
        !/^\d+$/.test(args.index) || !quote.options[args.index]) return tellPlayer(player, '&eThat choice expired. Check the listing again.');
    temp.remove(SALE_PREVIEW);
    quote.parent = quote.options[args.index];
    delete quote.options;
    var data = loadRegionData(quote.name);
    if (!isRegionForSale(data) || data.salePrice !== quote.price || quote.job !== data.requiresJob ||
        eligibleParents(player, data).indexOf(quote.parent) < 0) return tellPlayer(player, '&eThe listing changed. Check it again.');
    if (!quote.id) return executeXCommand('!region buy ' + quote.name + ' ' + quote.parent, player, true, getDiskHandler());
    quote.expires = Date.now() + 15000;
    temp.put(SALE_PREVIEW, JSON.stringify(quote));
    tellPlayer(player, '&7Extension of ' + regionAddress(quote.parent) + '&e. Right-click the sign within 15 seconds to buy.');
}
