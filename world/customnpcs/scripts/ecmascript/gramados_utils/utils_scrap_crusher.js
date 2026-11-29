load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');

var SCRAP_CRUSHER_PRICES_PATH = 'world/customnpcs/scripts/globals/global_prices.json';

// Resolve the authored composition, preferring an exact NBT entry.
function scrap_crusher_get_composition(prices, itemId, tag) {
    var entry = tag ? prices[itemId + '|' + JSON.stringify(tag)] : null;
    entry = entry || prices[itemId];
    return entry && entry.ore ? entry.ore : null;
}

// Returns output counts keyed by item ID including metadata.
function scrap_crusher_calculate(prices, outputIds, itemId, tag, count) {
    var result = {};
    if (outputIds.indexOf(itemId) !== -1) return result;
    var composition = scrap_crusher_get_composition(prices, itemId, tag);
    if (!composition) return result;

    for (var i = 0; i < outputIds.length; i++) {
        var outputId = outputIds[i];
        var ore = prices[outputId].ore;
        var metal = Object.keys(ore)[0];
        if (!composition[metal]) continue;
        var quantity = Math.floor(composition[metal] * count / ore[metal] + 1e-9);
        if (quantity > 0) result[outputId] = quantity;
    }
    return result;
}
