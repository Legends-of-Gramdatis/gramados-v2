// Creative staff scripted item, overworld only. No purchases or region edits.
// Right-click to inspect. Sneak-click a For Sale sign to save and remove it.
// Sneak-click a neighbouring block to restore the original sign, then inspect again.
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region.js');

var SIGN_KEY = 'dev_real_estate_sign';

function interact(event) {
    var player = event.player;
    if (event.type !== 2 || player.getGamemode() !== 1 || player.getWorld().getDimension().getId() !== 0) return;
    if (!playerHasPermission(player, '__ALL__', false)) return;
    event.setCanceled(true);

    var block = event.target;
    var pos = iposToPos(block.getPos());
    var data = player.getStoreddata();
    if (player.isSneaking() && data.has(SIGN_KEY)) {
        restoreSaleSign(player, pos, data);
        return;
    }

    if (block.getName() !== 'mts:decor') {
        tellPlayer(player, '&eClick a Trin For Sale sign. Target is ' + block.getName());
        return;
    }
    var nbt = block.getTileEntityNBT();
    var pack = nbt.getString('packID'), model = nbt.getString('systemName'), variant = nbt.getString('subName');
    tellPlayer(player, '&7' + pack + '.' + model + variant + ' at ' + [pos.x, pos.y, pos.z].join(' ') + ' | yaw ' + nbt.getDouble('anglesy'));
    if (pack !== 'iv_tdp_signage' || model !== 'real_estate_sign') return;

    if (!player.isSneaking()) {
        var regions = getTopRegionsAtPosition(pos, getAllRegionEntries());
        if (!regions.length) return tellPlayer(player, '&eNo region at this sign.');
        if (regions.length > 1) return tellPlayer(player, '&eMultiple regions share the highest priority here.');
        var name = regions[0].name;
        tellPlayer(player, '&b' + name);
        tellPlayer(player, isRegionForSale(name) ? '&aFor sale &e' + getAmountCoin(getRegionPrice(name)) : '&7Not for sale.');
        return;
    }

    if (variant !== '_for_sale') return tellPlayer(player, '&eOnly For Sale signs can be removed.');
    // Keep the entire tile, including its coordinates and rotation, across logouts.
    data.put(SIGN_KEY, nbt.toJsonString());
    world.setBlock(pos.x, pos.y, pos.z, 'minecraft:air', 0);
    tellPlayer(player, '&eSign saved. Sneak-click a block next to the empty space to restore it.');
}

function restoreSaleSign(player, pos, data) {
    var nbt = API.stringToNbt(data.get(SIGN_KEY));
    var x = nbt.getInteger('x'), y = nbt.getInteger('y'), z = nbt.getInteger('z');
    if (Math.abs(pos.x - x) + Math.abs(pos.y - y) + Math.abs(pos.z - z) !== 1) {
        return tellPlayer(player, '&eSneak-click a block touching the saved position at ' + [x, y, z].join(' '));
    }
    if (world.getBlock(x, y, z).getName() !== 'minecraft:air') {
        return tellPlayer(player, '&cThe saved position is occupied. The sign is still saved.');
    }

    // MTS reconstructs the decor from the tile NBT on its next update.
    world.setBlock(x, y, z, 'mts:decor', 0);
    world.getBlock(x, y, z).setTileEntityNBT(nbt);
    data.remove(SIGN_KEY);
    tellPlayer(player, '&aSign placed. Right-click it again to compare the variant, yaw and price.');
}
