load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_maths.js');
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_general.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_currency.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_perms.js");
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region_gadgets.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region_data.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_logging.js');

var API = Java.type('noppes.npcs.api.NpcAPI').Instance();
var world = API.getIWorld(0);
var REGION_REQUESTS_PATH = "world/customnpcs/scripts/data_auto/region_requests.json";

function loadRegionRequests() {
    if (!checkFileExists(REGION_REQUESTS_PATH)) createJsonFile(REGION_REQUESTS_PATH);
    return loadJson(REGION_REQUESTS_PATH) || {};
}

function ensurePlayerRegionRequestData(player, requests) {
    var uuid = player.getUUID();
    if (!requests[uuid]) requests[uuid] = { Name: player.getName(), TotalRequests: 0, OngoingRequests: [] };
    requests[uuid].Name = player.getName();
    if (typeof requests[uuid].TotalRequests !== "number") requests[uuid].TotalRequests = 0;
    if (!requests[uuid].OngoingRequests) requests[uuid].OngoingRequests = [];
    return requests[uuid];
}

function saveRegionRequests(requests) {
    saveJson(requests, REGION_REQUESTS_PATH);
}

function createRegionSetupRequest(player) {
    var region = getRegionAtEntity(player);
    var priority = region == null ? 0 : getRegionPriority(region);
    if (priority >= 2) return { success: false, reason: "configured" };

    var requests = loadRegionRequests();
    var playerData = ensurePlayerRegionRequestData(player, requests);
    var pos = getPlayerPos(player);
    for (var i = 0; i < playerData.OngoingRequests.length; i++) {
        var pending = playerData.OngoingRequests[i];
        if (pending.Type === "setup" && pending.Position && pending.Position.X === pos.x && pending.Position.Y === pos.y && pending.Position.Z === pos.z) {
            saveRegionRequests(requests);
            return { success: false, reason: "duplicate" };
        }
    }

    var request = {
        Type: "setup",
        Timestamp: new Date().getTime(),
        Position: { X: pos.x, Y: pos.y, Z: pos.z },
        Region: region
    };
    playerData.OngoingRequests.push(request);
    playerData.TotalRequests++;
    saveRegionRequests(requests);
    logToFile("region_requests", "<@&539939620901748775> " + player.getName() + " requested property region setup/value at X: " + pos.x + " Y: " + pos.y + " Z: " + pos.z + " (Region: " + region + ").");
    return { success: true, request: request };
}

function createRegionRevalueRequest(player) {
    var region = getRegionAtEntity(player);
    var priority = region == null ? 0 : getRegionPriority(region);
    if (priority < 2) return { success: false, reason: "not_configured" };
    if (!isRegionOwner(player.getName(), region)) return { success: false, reason: "not_owner" };

    var requests = loadRegionRequests();
    var playerData = ensurePlayerRegionRequestData(player, requests);
    for (var i = 0; i < playerData.OngoingRequests.length; i++) {
        var pending = playerData.OngoingRequests[i];
        if (pending.Type === "revalue" && pending.Region === region) {
            saveRegionRequests(requests);
            return { success: false, reason: "duplicate" };
        }
    }

    var pos = getPlayerPos(player);
    var request = {
        Type: "revalue",
        Timestamp: new Date().getTime(),
        Position: { X: pos.x, Y: pos.y, Z: pos.z },
        Region: region
    };
    playerData.OngoingRequests.push(request);
    playerData.TotalRequests++;
    saveRegionRequests(requests);
    logToFile("region_requests", "<@&539939620901748775> " + player.getName() + " requested revaluation of " + region + " at X: " + pos.x + " Y: " + pos.y + " Z: " + pos.z + ".");
    return { success: true, request: request };
}

/**
 * 
 * @param {IPlayer} player - The player object.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @returns {boolean} True if the purchase was successful, false otherwise.
 */
function purchaseRegion(player, region) {
    var data = loadRegionData(region);
    if (!data) {
        tellPlayer(player, "&cRegion data not found for: " + region);
        return false;
    }

    var price = getRegionPrice(region, player);
    if (price <= 0) {
        tellPlayer(player, "&cRegion " + region + " is not for sale.");
        return false;
    }

    if (!hasEnoughMoney(player, price)) {
        tellPlayer(player, "&cYou do not have enough money to purchase region " + region + ". Price: " + formatMoney(price));
        return false;
    }

    // Deduct money from player
    deductMoney(player, price);

    // Set the player as the new owner
    setRegionOwner(region, player.getName(), true);

    tellPlayer(player, "&aYou have successfully purchased region " + region + " for " + formatMoney(price) + ".");
    return true;
}

/**
 * Sets the owner of a region, regardless of any other ownership or permission settings.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {string} owner - The owner name.
 * @param {boolean} maintainTrusted - Whether to keep the existing trusted players list.
 * @returns {boolean} True if the owner was set, false otherwise.
 */
function setRegionOwner(region, owner, maintainTrusted) {
    var region_json = loadRegionData(region);
    if (region_json) {
        region_json.owner = owner;
        if (!maintainTrusted) {
            region_json.trusted = [];
        }
        return saveRegionData(region, region_json);
    }
    return false;
}

/**
 * Removes the owner of a region, making it unowned/available.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @returns {boolean} True if the owner was removed, false otherwise.
 */
function removeRegionOwner(region) {
    return setRegionOwner(region, null, true);
}

/**
 * Adds a player to the trusted list of a region, allowing them access without being the owner.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {string} playerName - The player name to add.
 * @returns {boolean} True if the player was added or is already trusted, false otherwise.
*/
function addRegionTrustedPlayer(region, playerName) {
    var region_trusted = getRegionTrustedPlayers(region);
    if (!includes(region_trusted, playerName)) {
        region_trusted.push(playerName);
        return setRegionTrustedPlayers(region, region_trusted);
    }
    return includes(region_trusted, playerName);
}

/**
 * Adds multiple players to the trusted list of a region, allowing them access without being the owner.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {Array<string>} playerNames - The list of player names to add.
 * @returns {boolean} True if the players were added, false otherwise.
*/
function addRegionTrustedPlayers(region, playerNames) {
    var region_trusted = getRegionTrustedPlayers(region);
    for (var i = 0; i < playerNames.length; i++) {
        if (!includes(region_trusted, playerNames[i])) {
            region_trusted.push(playerNames[i]);
        }
    }
    return setRegionTrustedPlayers(region, region_trusted);
}

/**
 * Removes a player from the trusted list of a region.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {string} playerName - The player name to remove.
 * @returns {boolean} True if the player was removed, false otherwise.
*/
function removeRegionTrustedPlayer(region, playerName) {
    var region_trusted = getRegionTrustedPlayers(region);
    region_trusted = array_remove(region_trusted, playerName)
    return setRegionTrustedPlayers(region, region_trusted);
}

/**
 * Removes multiple players from the trusted list of a region.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {Array<string>} playerNames - The list of player names to remove.
 * @returns {boolean} True if the players were removed, false otherwise.
 */
function removeRegionTrustedPlayers(region, playerNames) {
    var region_trusted = getRegionTrustedPlayers(region);
    for (var i = 0; i < playerNames.length; i++) {
        region_trusted = array_remove(region_trusted, playerNames[i]);
    }
    return setRegionTrustedPlayers(region, region_trusted);
}

/** 
 * Removes all players from the trusted list of a region.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @returns {boolean} True if the trusted list was cleared, false otherwise.
*/
function removeAllRegionTrustedPlayers(region) {
    return setRegionTrustedPlayers(region, []);
}

// Only explicit ownership and trust grant a role. Public access and permissions do not.
function getRegionOwnerName(region) {
    var data = getRegionAccessData(region);
    return data && data.owner;
}

function getRegionTrustedPlayers(region) {
    var data = getRegionAccessData(region);
    return data && data.trusted ? data.trusted : [];
}

function isRegionOwner(playerName, region) {
    return getRegionOwnerName(region) === playerName;
}

function isRegionTrusted(playerName, region) {
    return includes(getRegionTrustedPlayers(region), playerName);
}

function getRegionAccessType(playerName, region) {
    var data = getRegionAccessData(region);
    if (isRegionOwner(playerName, data)) return 'owner';
    return isRegionTrusted(playerName, data) ? 'trusted' : null;
}

/**
 * Sets the list of trusted players for a region.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @param {Array<string>} playerNames - The list of player names to set as trusted.
 * @returns {boolean} True if the list was set successfully, false otherwise.
*/
function setRegionTrustedPlayers(region, playerNames) {
    var region_json = loadRegionData(region);
    if (region_json) {
        region_json.trusted = playerNames;
        return saveRegionData(region, region_json);
    }
    return false;
}

// Areas are measured in square blocks. Each improvement adds to the full land surface.
var REGION_VALUATION_FIELDS = {
    landValue: { label: "Local value per block²" },
    landSurface: { label: "Land surface", percent: 2 },
    housing: { label: "Housing", percent: 98 },
    farmland: { label: "Farmland", percent: 1 },
    infrastructure: { label: "Infrastructure", percent: 18 },
    workplace: { label: "Workplace", percent: 90 }
};

// Land value and sale price are in cents. Round only the final total.
function calculateRegionValue(valuation) {
    if (!valuation || valuation.landValue == null || valuation.landSurface == null) return;
    var weightedArea = 0;
    for (var field in valuation) {
        if (field !== "landValue") weightedArea += valuation[field] * REGION_VALUATION_FIELDS[field].percent;
    }
    return Math.round(valuation.landValue * weightedArea / 100);
}

/**
 * Retrieves the price of a region.
 * @param {string} region - The region name.
 * @param {IPlayer} player - The player.
 * @returns {number} The price of the region.
 */
function getRegionPrice(region, player) {
    var worldData = getWorldData();
    var region_json = loadRegionData(region);
    if (region_json
        && region_json.saleType
        && region_json.saleType === "buy"
        && region_json.salePrice) {
        return region_json.salePrice;
    }
    if (region_json && region_json.saleType === "rent") {
        if (player) {
            tellPlayer(player, "&eRegion " + region + " is sat for rent. Region price is not counted.");
        }
        return 0;
    }
    return 0;
}

/**
 * Returns the owner text that should appear on linked owner signs.
 * Preserves legacy CST behavior: server-owned and for-sale regions show "Available".
 * @param {string} region - Region name without prefix.
 * @returns {string}
 */
function getRegionSignTextOwner(region) {
    var owner = getRegionOwnerName(region);
    var status = "Not Owned"
    if (owner) {
        if (owner.toLowerCase() === "gramados") {
            status = "Not Owned";
        }
        status = owner;
    }
    return status;
}

function getRegionSignTextPrice(region) {
    var price = getRegionPrice(region);
    return price > 0 ? formatMoney(price) : "N/A";
}

function getRegionSignTextStatus(region) {
    var data = getRegionAccessData(region);
    if (isRegionForRent(data)) return "For Rent";
    if (isRegionForSale(data)) return "For Sale";
    var owner = getRegionOwnerName(data);
    return owner && owner.toLowerCase() !== "gramados" ? owner : "Not For Sale";
}

function getRegionSignTextByType(region, signType) {
    if (signType === "owner") {
        return getRegionSignTextOwner(region);
    }
    if (signType === "price") {
        return getRegionSignTextPrice(region);
    }
    if (signType === "status") {
        return getRegionSignTextStatus(region);
    }
    return "";
}

/**
 * Reads a sign line text at the given coordinates.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} line - 1..4
 * @returns {string|null}
 */
function getSignLineAt(x, y, z, line) {
    var blk = world.getBlock(x, y, z);
    if (!blk || !blk.getTileEntity) return null;
    var te = blk.getTileEntity();
    if (!te) return null;
    var li = parseInt(line, 10);
    if (isNaN(li) || li < 1) li = 1; if (li > 4) li = 4;
    var key = "Text" + li;
    var raw = te.getString(key);
    if (!raw) return "";
    var obj = JSON.parse(raw);
    if (obj && typeof obj.text === "string") return obj.text;
    return raw;
}

/**
 * Sets a sign line text at the given coordinates.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} line - 1..4
 * @param {string} text - Plain text to display
 * @returns {boolean} true if set attempted
 */
function setSignLineAt(x, y, z, line, text) {
    var blk = world.getBlock(x | 0, y | 0, z | 0);
    if (!blk || !blk.getTileEntityNBT) return false;
    var te = blk.getTileEntityNBT();
    if (!te) return false;
    var li = parseInt(line, 10);
    if (isNaN(li) || li < 1) li = 1; if (li > 4) li = 4;
    var key = "Text" + li;
    var safe = text == null ? "" : ("" + text);
    var json = JSON.stringify({ text: safe });
    te.setString(key, json);
    blk.setTileEntityNBT(te);
    // Force block update to reflect changes visually
    try { if (blk.update) blk.update(); } catch (e) { }
    return true;
}

/**
 * Adds or updates a region's linked owner sign list with a new sign reference.
 * Avoids duplicates by (x,y,z,line).
 * @param {string} region - Region name without prefix
 * @param {{x:number,y:number,z:number,line?:number}} sign
 * @returns {boolean}
 */
function addRegionOwnerSign(region, sign) {
    var worldData = getWorldData();
    var key = "region_" + region;
    var str = worldData.get(key);
    if (!str) return false;
    var data;
    try { data = JSON.parse(str); } catch (e) { return false; }
    if (!data.ownerSigns) data.ownerSigns = [];
    var sx = sign.x;
    var sy = sign.y;
    var sz = sign.z;
    var sl = (sign.line != null ? (sign.line | 0) : 2);
    var stype = sign.type == null ? null : ("" + sign.type).toLowerCase();
    if (stype !== "owner" && stype !== "price" && stype !== "status") {
        stype = null;
    }

    var merged = createSignData(sx, sy, sz, null, null, null, null);
    var kept = [];

    for (var i = 0; i < data.ownerSigns.length; i++) {
        var entry = data.ownerSigns[i];
        if (!entry) {
            continue;
        }

        var ex = entry.x;
        var ey = entry.y;
        var ez = entry.z;
        if (entry.pos) {
            ex = entry.pos.x;
            ey = entry.pos.y;
            ez = entry.pos.z;
        }

        if ((ex | 0) === sx && (ey | 0) === sy && (ez | 0) === sz) {
            var existing = refactorSign(entry);
            for (var l = 0; l < existing.lines.length; l++) {
                if (existing.lines[l]) {
                    merged.lines[l] = existing.lines[l];
                }
            }
            continue;
        }

        kept.push(entry);
    }

    merged.lines[sl - 1] = stype;
    kept.push(merged);
    data.ownerSigns = kept;
    worldData.put(key, JSON.stringify(data));
    return true;
}

function getAllRegionSigns(region) {
    var data = loadRegionData(region);
    if (!data || !data.ownerSigns) return [];
    var signs = [];
    for (var i = 0; i < data.ownerSigns.length; i++) {
        signs.push(refactorSign(data.ownerSigns[i]));
    }
    return signs;
}

function createSignData(x, y, z, line1, line2, line3, line4) {
    var signData = {
        "pos": {
            "x": x,
            "y": y,
            "z": z
        },
        "lines": [
            line1,
            line2,
            line3,
            line4
        ]
    }
    return signData;
}

function refactorSign(signEntry) {
    // Old format: { x, y, z, line }
    // New format: { pos: { x, y, z }, lines: [null, null, line, null] }

    if (signEntry.lines) {
        return signEntry;
    }

    var x = signEntry.x;
    var y = signEntry.y;
    var z = signEntry.z;
    var lineId = signEntry.line;
    var line1 = null
    var line2 = null
    var line3 = null
    var line4 = null
    if (lineId === 1) line1 = "owner";
    else if (lineId === 2) line2 = "owner";
    else if (lineId === 3) line3 = "owner";
    else if (lineId === 4) line4 = "owner";
    return createSignData(x, y, z, line1, line2, line3, line4);
}

/**
 * Writes the current owner name to all linked owner signs for a region.
 * @param {string} region - Region name without prefix
 * @returns {boolean}
 */
function updateRegionSigns(region) {
    var ownerSigns = getAllRegionSigns(region);

    for (var i = 0; i < ownerSigns.length; i++) {
        var sign = ownerSigns[i];
        for (var l = 0; l < sign.lines.length; l++) {
            var lineType = sign.lines[l];
            if (lineType) {
                setSignLineAt(sign.pos.x, sign.pos.y, sign.pos.z, l + 1, getRegionSignTextByType(region, lineType.toLowerCase()));
            }
        }
    }
}

/**
 * Calculates the size (air blocks) of a cuboid.
 * @param {IPlayer} player - The player.
 * @param {string} cuboid - The cuboid name.
 * @param {string} [subCuboidId] - The optional ID of the sub-cuboid.
 * @returns {number} The total size (air blocks) of the region.
 */
function calculateCuboidSize(player, cuboid, subCuboidId) {
    var worldData = getWorldData();
    cuboid = "region_" + cuboid;
    var cuboidData = JSON.parse(worldData.get(cuboid));
    if (!cuboidData) {
        tellPlayer(player, "&cRegion data not found for: " + cuboid);
        return 0;
    }

    if (!cuboidData.positions) {
        tellPlayer(player, "&cNo sub-cuboids found for: " + cuboid);
        return 0;
    }

    var totalAirBlocks = 0;
    var processedBlocks = {};
    var subCuboids = cuboidData.positions;

    if (subCuboidId) {
        // Handle single ID or list of IDs
        var subCuboidIds = Array.isArray(subCuboidId) ? subCuboidId : [subCuboidId];
        for (var i = 0; i < subCuboidIds.length; i++) {
            var subCuboid = subCuboids[subCuboidIds[i]];
            if (!subCuboid) {
                throw new Error("Sub-cuboid with ID " + subCuboidIds[i] + " not found in cuboid " + cuboid);
            }
            totalAirBlocks += calculateSubCuboidSize(subCuboid, processedBlocks);
        }
    } else {
        for (var i = 0; i < subCuboids.length; i++) {
            totalAirBlocks += calculateSubCuboidSize(subCuboids[i], processedBlocks);
        }
    }

    return totalAirBlocks;
}

/**
 * Calculates the size (air blocks) of a single sub-cuboid.
 * @param {Object} subCuboid - The sub-cuboid data.
 * @param {Object} processedBlocks - The set of already processed blocks.
 * @returns {number} The size (air blocks) of the sub-cuboid.
 */
function calculateSubCuboidSize(subCuboid, processedBlocks) {
    var totalAirBlocks = 0;

    var minX = Math.min(subCuboid.xyz1[0], subCuboid.xyz2[0]);
    var maxX = Math.max(subCuboid.xyz1[0], subCuboid.xyz2[0]);
    var minY = Math.min(subCuboid.xyz1[1], subCuboid.xyz2[1]);
    var maxY = Math.max(subCuboid.xyz1[1], subCuboid.xyz2[1]);
    var minZ = Math.min(subCuboid.xyz1[2], subCuboid.xyz2[2]);
    var maxZ = Math.max(subCuboid.xyz1[2], subCuboid.xyz2[2]);

    for (var x = minX; x <= maxX; x++) {
        for (var y = minY; y <= maxY; y++) {
            for (var z = minZ; z <= maxZ; z++) {
                var blockKey = x + "," + y + "," + z;
                if (!processedBlocks[blockKey] && world.getBlock(x, y, z).isAir()) {
                    processedBlocks[blockKey] = true;
                    totalAirBlocks++;
                }
            }
        }
    }

    return totalAirBlocks;
}

/**
 * Calculates the floor space (2D area) of a cuboid.
 * @param {IPlayer} player - The player.
 * @param {string} cuboid - The cuboid name.
 * @param {string} [subCuboidId] - The optional ID of the sub-cuboid.
 * @returns {number} The total floor space of the region.
 */
function calculateCuboidFloorSpace(player, cuboid, subCuboidId) {
    var worldData = getWorldData();
    cuboid = "region_" + cuboid;
    var cuboidData = JSON.parse(worldData.get(cuboid));
    tellPlayer(player, "&aCalculating floor space for: " + cuboid);
    if (!cuboidData) {
        tellPlayer(player, "&cRegion data not found for: " + cuboid);
        return 0;
    }

    if (!cuboidData.positions) {
        tellPlayer(player, "&cNo sub-cuboids found for: " + cuboid);
        return 0;
    }

    var totalFloorSpace = 0;
    var processedBlocks = {};
    var subCuboids = cuboidData.positions;

    if (subCuboidId) {
        var subCuboid = subCuboids[subCuboidId];
        if (!subCuboid) {
            throw new Error("Sub-cuboid with ID " + subCuboidId + " not found in cuboid " + cuboid);
        }
        totalFloorSpace += calculateSubCuboidFloorSpace(subCuboid, processedBlocks);
    } else {
        for (var i = 0; i < subCuboids.length; i++) {
            totalFloorSpace += calculateSubCuboidFloorSpace(subCuboids[i], processedBlocks);
        }
    }

    return totalFloorSpace;
}

/**
 * Calculates the floor space (2D area) of a single sub-cuboid.
 * @param {Object} subCuboid - The sub-cuboid data.
 * @param {Object} processedBlocks - The set of already processed blocks.
 * @returns {number} The floor space of the sub-cuboid.
 */
function calculateSubCuboidFloorSpace(subCuboid, processedBlocks) {
    var totalFloorSpace = 0;

    var minX = Math.min(subCuboid.xyz1[0], subCuboid.xyz2[0]);
    var maxX = Math.max(subCuboid.xyz1[0], subCuboid.xyz2[0]);
    var minZ = Math.min(subCuboid.xyz1[2], subCuboid.xyz2[2]);
    var maxZ = Math.max(subCuboid.xyz1[2], subCuboid.xyz2[2]);
    var y = Math.min(subCuboid.xyz1[1], subCuboid.xyz2[1]); // Use the lowest Y level as the floor

    for (var x = minX; x <= maxX; x++) {
        for (var z = minZ; z <= maxZ; z++) {
            var blockKey = x + "," + y + "," + z;
            if (!processedBlocks[blockKey] && world.getBlock(x, y, z).isAir()) {
                processedBlocks[blockKey] = true;
                totalFloorSpace++;
            }
        }
    }

    return totalFloorSpace;
}

/**
 * Calculates the total size and floor space of a cuboid group.
 * @param {IPlayer} player - The player.
 * @param {Object} cuboidGroup - The cuboid group data.
 * @returns {Object} An object containing the total size and floor space.
 */
function calculateCuboidGroupSize(player, cuboidGroup) {
    var totalSize = 0;
    var floorSpace = 0;
    var visitedBlocks = {}; // Use an object instead of Set

    for (var cuboidId in cuboidGroup) {
        // tellPlayer(player, "&aCalculating size for cuboid: &e" + cuboidId);
        var subCuboids = cuboidGroup[cuboidId];
        for (var i = 0; i < subCuboids.length; i++) {
            var subCuboidId = subCuboids[i];
            var cuboidData = getCuboidData(cuboidId, subCuboidId);
            // tellPlayer(player, "&aCalculating size for sub-cuboid: &e" + JSON.stringify(cuboidData));

            if (!cuboidData) {
                continue;
            }

            var xyz1 = cuboidData.xyz1;
            var xyz2 = cuboidData.xyz2;
            var x1 = xyz1[0], y1 = xyz1[1], z1 = xyz1[2];
            var x2 = xyz2[0], y2 = xyz2[1], z2 = xyz2[2];

            for (var x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
                for (var y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
                    for (var z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) {
                        var blockKey = x + "," + y + "," + z;
                        if (!visitedBlocks[blockKey]) {
                            visitedBlocks[blockKey] = true; // Mark block as visited
                            var block = world.getBlock(x, y, z);

                            if (block.isAir()) {
                                totalSize++;
                            }

                            if (y === Math.min(y1, y2)) {
                                floorSpace++;
                            }
                        }
                    }
                }
            }
        }
    }

    // tellPlayer(player, "&aTotal size: &e" + totalSize);
    // tellPlayer(player, "&aFloor space: &e" + floorSpace);

    return {
        total_size: totalSize,
        floor_space: floorSpace
    };
}

/**
 * Retrieves the data of a cuboid.
 * @param {string} cuboid - The cuboid name.
 * @param {string} subCuboidId - The sub-cuboid ID.
 * @returns {Object} - The cuboid data.
 */
function getCuboidData(cuboid, subCuboidId) {
    var worldData = getWorldData();
    var cuboidData = JSON.parse(worldData.get(["region_" + cuboid]));
    if (!cuboidData) {
        return null;
    }

    var subCuboids = cuboidData.positions;
    return subCuboids[subCuboidId];
}

/**
 * Checks whether a player's current position lies within ANY sub-cuboid of a region.
 * @param {IPlayer} player - The player instance.
 * @param {string} regionName - The region/cuboid name (without the `region_` prefix).
 * @returns {boolean} True if the player is inside the region, false otherwise.
 */
function isPlayerInRegion(player, regionName) {

    var data = loadRegionData(regionName);

    if (!data || !data.positions || !data.positions.length) {
        return false;
    }

    var player_position = getPlayerPos(player);

    for (var i = 0; i < data.positions.length; i++) {
        var sub = data.positions[i];
        if (isWithinAABB(player_position, sub.xyz1, sub.xyz2)) {
            return true;
        }
    }
    return false;
}

// Use the caller's permission service so CST keeps its command disk and scoreboard.
function canPerformRegionAction(playerName, region, action, hasPermission) {
    var data = getRegionAccessData(region);
    if (!data) return false;
    return (action === 'interact' && data.allInteract)
        || (action === 'build' && data.allBuild)
        || (action === 'attack' && data.allAttack)
        || getRegionAccessType(playerName, data) !== null
        || hasPermission();
}

function canPlayerPerformRegionAction(player, region, action, data) {
    return canPerformRegionAction(player.getName(), data || region, action, function() {
        return playerHasPermission(player, getRegionPermissionId(region));
    });
}

function canPlayerInteractInRegion(player, region, data) {
    return canPlayerPerformRegionAction(player, region, 'interact', data);
}

function canPlayerBuildInRegion(player, region, data) {
    return canPlayerPerformRegionAction(player, region, 'build', data);
}

function canPlayerAttackInRegion(player, region, data) {
    return canPlayerPerformRegionAction(player, region, 'attack', data);
}

// Processing stations require an active linked permission, even for admins.
function canUseRegionMachine(player, region) {
    var id = getRegionPermissionId(region);
    var permission = loadPermissionData(id);
    return !!(permission && permission.meta && permission.meta._regionActive
        && (permission.meta._regionAllInteract || playerHasPermission(player, id)));
}

function getRegionPriority(region) {
    var data = loadRegionData(region);
    var p = parseInt(data.priority, 10);
    return isNaN(p) ? 0 : p;
}

function getAllRegionsAtPosition(pos) {
    var region_names = getAllRegions();
    var res = [];
    for (var i = 0; i < region_names.length; i++) {
        var name = region_names[i];
        var data = loadRegionData(name);
        if (!data || !data.positions || !data.positions.length) continue;
        for (var j = 0; j < data.positions.length; j++) {
            var sub = data.positions[j];
            if (isWithinAABB(pos, sub.xyz1, sub.xyz2)) {
                res.push(name);
                break;
            }
        }
    }
    return res;
}

/**
 * Returns the name of the region with the highest priority that contains the given position.
 * @param {Object} pos - The position object with x, y, z coordinates.
 * @returns {string|null} The name of the region with the highest priority, or null if none found.
*/
function getRegionAtPosition(pos) {
    var matches = getTopRegionsAtPosition(pos, getAllRegionEntries());
    return matches.length ? matches[0].name : null;
}

// Reuse one region snapshot for multi-block actions. Keep ties in world-data order.
function getTopRegionsAtPosition(pos, regions) {
    var matches = [], priority = -Infinity;
    for (var i = 0; i < regions.length; i++) {
        var region = regions[i], data = region.data;
        if (data.priority < priority) continue;
        if (!data.positions.some(function(sub) { return isWithinAABB(pos, sub.xyz1, sub.xyz2); })) continue;
        if (data.priority > priority) {
            priority = data.priority;
            matches = [];
        }
        matches.push(region);
    }
    return matches;
}

function getRegionAtEntity(entity) {
    return getRegionAtPosition(iposToPos(entity.getPos()));
}

/**
 * Returns a list of region names for which the player's current position is inside any sub-cuboid.
 * @param {IPlayer} player - The player instance.
 * @returns {Array<string>} Array of region names (without the `region_` prefix).
 */
function getAllRegionsAtPlayerPos(player) {
    return getAllRegionsAtPosition(getPlayerPos(player));
}

/**
 * Filters a list of cuboid/region names by substring match.
 * @param {Array<string>} regionNameList
 * @param {string} needle
 * @returns {Array<string>}
*/
function filterRegionsByString(regionNameList, needle) {
    var out = [];
    for (var i = 0; i < regionNameList.length; i++) {
        if (regionNameList[i].indexOf(needle) !== -1) {
            out.push(regionNameList[i]);
        }
    }
    return out;
}

/**
 * Returns the sale status of a region.
 * @param {string} region - The region name (without the 'region_' prefix).
 * @returns {number} 0 = Not for sale, 1 = For sale, 2 = For rent, -1 = Unknown.
 */
function getRegionSaleStatus(region) {
    var data = getRegionAccessData(region);
    if (!data) return -1;
    if (data.forSale) {
        if (data.saleType === "rent") {
            return 2;
        } else if (data.saleType === "buy") {
            return 1;
        }
    }
    return 0;
}

function isRegionForSale(region) {
    return getRegionSaleStatus(region) === 1;
}

function isRegionForRent(region) {
    return getRegionSaleStatus(region) === 2;
}

function DisplayRegionInfo(player, region) {
    var data = loadRegionData(region);
    if (!data) {
        tellPlayer(player, "&cRegion data not found for: " + region);
        return;
    }

    DisplayRegionDataInfo(player, data);
}

function DisplayRegionDataInfo(player, regionData) {
    var owner = getRegionOwnerName(regionData) || "Not Owned";
    var price = getRegionPrice(regionData.name);
    var saleStatus = getRegionSaleStatus(regionData.name);
    var saleTypeText = saleStatus === 1 ? "For Sale" : (saleStatus === 2 ? "For Rent" : "Not For Sale");

    tellPlayer(player, "&7[Region Info] &e" + regionData.name);
    tellPlayer(player, "&7Owner: &e" + owner);
    tellPlayer(player, "&7Price: &e" + (price > 0 ? formatMoney(price) : "N/A"));
    tellPlayer(player, "&7Sale Status: &e" + saleTypeText);
}
