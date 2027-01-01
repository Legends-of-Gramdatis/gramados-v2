load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_maths.js');
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_general.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_perms.js");
var API = Java.type('noppes.npcs.api.NpcAPI').Instance();
var world = API.getIWorld(0);

/**
 * Saves the data of a region to world data.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {Object} data - The region data object to save.
 * @returns {boolean} True if the data was saved successfully, false otherwise.
*/
function saveRegionData(region, data) {
    var worldData = getWorldData();
    worldData.put(["region_" + region], JSON.stringify(data));
    syncRegionPermission(region, data);
    updateRegionSigns(region);
    return true;
}

function removeRegionData(region) {
    var worldData = getWorldData();
    worldData.remove(["region_" + region]);
    syncRegionPermission(region, null);
    return true;
}

function createRegionData(region) {
    var worldData = getWorldData();
    var worldAge = new Date().getTime();
    var region_json = {
        displayName: region,
        positions: [],
        created: worldAge,
        updated: worldAge,
        owner: null,
        rentedAt: new Date().getTime(),
        rentTimeCredit: 0,
        maxRentTime: getStringTime('6mon'),
        rentTime: getStringTime('1w'),
        forSale: false,
        saleType: "buy",
        priority: 0,
        salePrice: 0,
        rentPrice: 0,
        flags: {
            noFallDamage: false,
        },
        allInteract: false,
        allBuild: false,
        allAttack: false,
        trusted: [],
    };
    worldData.put(["region_" + region], JSON.stringify(region_json));
    syncRegionPermission(region, region_json);
    return region_json;
}

/**
 * Synchronizes the corresponding region permission entry with region ownership/trusted data.
 *
 * Permission id convention follows CST Region+Permittable domain: `regions.<regionName>`.
 * This helper keeps a managed list of region-derived players in
 * `perm.meta._regionManagedPlayers` so manual permission players are preserved.
 *
 * @param {string} region - Region name without `region_` prefix.
 * @param {Object} regionData - Region payload saved in world data.
 * @returns {boolean}
 */
function syncRegionPermission(region, regionData) {
    if (!region) return false;

    var permissionId = getRegionPermissionId(region);
    var now = new Date().getTime();

    var perm = loadPermissionData(permissionId);
    if (!perm) {
        perm = createDefaultPermissionData();
        perm.created = now;
    }

    if (typeof perm.enabled !== 'boolean') perm.enabled = !!perm.enabled;
    if (!perm.teams) perm.teams = [];
    if (!perm.players) perm.players = [];
    if (!perm.jobs) perm.jobs = [];
    if (!perm.meta) perm.meta = {};

    var previousManaged = perm.meta._regionManagedPlayers || [];
    var players = perm.players;

    // Remove previous auto-managed players before re-adding current owner/trusted.
    for (var i = 0; i < previousManaged.length; i++) {
        players = array_remove(players, previousManaged[i]);
    }

    var nextManaged = [];
    var access = getRegionAccessData(regionData);
    if (access) {
        var owner = access.owner;
        if (owner != null) {
            owner = owner.trim();
            if (owner.length > 0) nextManaged.push(owner);
        }

        var trusted = access.trusted || [];
        for (var t = 0; t < trusted.length; t++) {
            var tr = trusted[t];
            if (tr == null) continue;
            tr = tr.trim();
            if (tr.length > 0 && !includes(nextManaged, tr)) {
                nextManaged.push(tr);
            }
        }
    }

    for (var j = 0; j < nextManaged.length; j++) {
        if (!includes(players, nextManaged[j])) {
            players.push(nextManaged[j]);
        }
    }

    perm.players = players;
    perm.meta._regionManagedPlayers = nextManaged;
    perm.meta._regionActive = regionData != null;
    perm.meta._regionAllInteract = access != null && access.allInteract === true;
    perm.updated = now;

    return savePermissionData(permissionId, perm);
}

/**
 * Loads the data of a region from world data.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @returns {Object|null} The region data object, or null if not found or on error.
*/
function loadRegionData(region) {
    var dataStr = getWorldData().get(["region_" + region]);
    if (dataStr) {
        return JSON.parse(dataStr);
    }
    return null;
}

// Access reads accept a region ID or its already loaded data. Keep writes on the raw record.
function getRegionAccessData(region) {
    return typeof region === 'string' ? loadRegionData(region) : region;
}

function getRegionPermissionId(regionName) {
    return 'regions.' + regionName;
}

/**
 * Returns an array of all region names stored in world data.
 * @returns {Array<string>} An array of region names (without the 'region_' prefix).
*/
function getAllRegions() {
    var region_names = [];
    var keys = getWorldData().getKeys();
    for (var i = 0; i < keys.length; i++) {
        var k = '' + keys[i];
        if (k.indexOf('region_') === 0) {
            region_names.push(k.substring('region_'.length));
        }
    }
    return region_names;
}

function get_region_types() {
    return ["Domain", "Farm", "Garage", "Dealership", "Office", "FishingHut"];
}

function parseRegionName(regionName) {
    // examples:
    // "IslandName_TownName_StreetName_123_UnitName_Type"
    // "IslandName_TownName_StreetName_UnitName_Type"
    // "IslandName_TownName_StreetName_123_Type"
    // "IslandName_TownName_StreetName_Type"
    if (!regionName) return null;
    var parts = regionName.split('_');
    var island_name = parts[0];
    var town_name = parts[1];
    var street_name = parts[2];
    var street_number = null;
    var unit_name = null;
    var type_name = null;
    var last_part = parts[parts.length - 1];
    var details_end = parts.length;

    if (includes(get_region_types(), last_part)) {
        type_name = last_part;
        details_end--;
    }

    // part 3 could be street number, check if it's an int
    if (details_end > 3) {
        var num = parseInt(parts[3]);
        if (!isNaN(num)) {
            street_number = num;
            if (details_end > 4) {
                unit_name = parts.slice(4, details_end).join('_');
            }
        } else {
            unit_name = parts[3];
            if (details_end > 4) {
                unit_name = parts.slice(3, details_end).join('_');
            }
        }
    }
    return {
        island: island_name,
        town: town_name,
        street: street_name,
        number: street_number,
        unit: unit_name,
        type: type_name
    };
}

function assembleRegionAddress(parsed) {
    var sentence = '';
    if (parsed.unit) {
        sentence = assembleNamedRegionAddress(parsed, "&b");
    } else {
        sentence = assembleStreetAddress(parsed.number, parsed.street, parsed.town, parsed.island);
    }

    if (parsed.type) {
        sentence += ' (' + addSpacesToCamelCase(parsed.type, "&7") + ')';
    }

    return sentence;
}

function assembleNamedRegionAddress(parsed, color) {
    var sentence = addSpacesToCamelCase(parsed.unit, color) + ', ';
    sentence += assembleStreetAddress(parsed.number, parsed.street, parsed.town, parsed.island);
    return sentence;
}

function assembleStreetAddress(number, street, town, island) {
    var sentence = '';
    if (number) sentence += '&e#' + number + '&r ';
    if (street) sentence += addSpacesToCamelCase(street, "&e") + ', ';
    if (town && town !== 'Countryside') sentence += addSpacesToCamelCase(town, "&e") + ', ';
    if (island) sentence += addSpacesToCamelCase(island, "&e");
    return sentence;
}

function addSpacesToCamelCase(str, color) {
    if (!str) return str;
    var result = str.replace(/([A-Z])/g, ' $1').trim();
    result = result.replace(/([0-9]+)/g, ' $1').trim();
    if (color) {
        result = color + result + '&r';
    }
    return result;
}