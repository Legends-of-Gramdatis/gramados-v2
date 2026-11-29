load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_scrap_crusher.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

var SCRAP_CRUSHER_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/modules/scrapCrusher/config.json';

function interact(event) {
    var player = event.player;
    var held = player.getMainhandItem();
    if (!held || held.isEmpty()) {
        tellPlayer(player, '&eHold a stack of scrap in your main hand to crush it.');
        return;
    }

    var prices = loadJson(SCRAP_CRUSHER_PRICES_PATH);
    var config = loadJson(SCRAP_CRUSHER_CONFIG_PATH);
    var itemId = held.getName() + ':' + held.getItemDamage();
    var tag = held.hasNbt() ? JSON.parse(held.getNbt().toJsonString()) : null;
    var count = held.getStackSize();
    var outputs = scrap_crusher_calculate(prices, config.outputs, itemId, tag, count);
    var keys = Object.keys(outputs);
    if (!keys.length) {
        tellPlayer(player, '&eThis stack cannot yield any recoverable metal. Try a larger stack.');
        return;
    }

    var world = player.getWorld();
    var rewards = [];
    for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var split = key.lastIndexOf(':');
        var stack = world.createItem(key.substring(0, split), parseInt(key.substring(split + 1), 10), 1);
        var remaining = outputs[key];
        while (remaining > 0) {
            var reward = stack.copy();
            var size = Math.min(remaining, stack.getMaxStackSize());
            reward.setStackSize(size);
            rewards.push(reward);
            remaining -= size;
        }
    }

    held.setStackSize(0);
    for (var j = 0; j < rewards.length; j++) {
        if (!player.giveItem(rewards[j])) player.dropItem(rewards[j]);
    }
    tellPlayer(player, '&aScrap crushed. Recovered metal grit has been returned to you.');
}
