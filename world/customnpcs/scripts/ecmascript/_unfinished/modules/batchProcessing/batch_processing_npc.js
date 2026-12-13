load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

var BATCH_PROCESSING_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/_unfinished/modules/batchProcessing/config.json';
var BATCH_PROCESSING_PROFILE_KEY = 'batch_processing_machine_profile';
var BATCH_PROCESSING_CONFIG = loadJson(BATCH_PROCESSING_CONFIG_PATH);

function init(event) {
    batch_processing_initialize_profile(event.npc);
}

function interact(event) {
    var npc = event.npc;
    var player = event.player;

    batch_processing_initialize_profile(npc);

    var profile = batch_processing_get_profile(npc);
    if (!profile) {
        tellPlayer(player, '&cThis machine has no valid profile. Please contact an administrator.');
        return;
    }

    tellPlayer(player, '&e' + profile.DisplayName + ' is not operational yet.');
}

function batch_processing_initialize_profile(npc) {
    if (!BATCH_PROCESSING_CONFIG || !BATCH_PROCESSING_CONFIG.MachineProfiles) {
        return false;
    }

    var storeddata = npc.getStoreddata();
    if (storeddata.has(BATCH_PROCESSING_PROFILE_KEY)) {
        return true;
    }

    var profileId = BATCH_PROCESSING_CONFIG.DefaultMachineProfile;
    if (!profileId || !BATCH_PROCESSING_CONFIG.MachineProfiles[profileId]) {
        return false;
    }

    storeddata.put(BATCH_PROCESSING_PROFILE_KEY, profileId);
    return true;
}

function batch_processing_get_profile(npc) {
    if (!BATCH_PROCESSING_CONFIG || !BATCH_PROCESSING_CONFIG.MachineProfiles) {
        return null;
    }

    var storeddata = npc.getStoreddata();
    if (!storeddata.has(BATCH_PROCESSING_PROFILE_KEY)) {
        return null;
    }

    var profileId = String(storeddata.get(BATCH_PROCESSING_PROFILE_KEY));
    return BATCH_PROCESSING_CONFIG.MachineProfiles[profileId] || null;
}
