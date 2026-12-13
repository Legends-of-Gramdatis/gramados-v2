load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

var BATCH_PROCESSING_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/_unfinished/modules/batchProcessing/config.json';
var BATCH_PROCESSING_CONFIG = loadJson(BATCH_PROCESSING_CONFIG_PATH);

function interact(event) {
    var player = event.player;

    if (!BATCH_PROCESSING_CONFIG || !BATCH_PROCESSING_CONFIG.Machines) {
        tellPlayer(player, '&cThis machine is unavailable. Please contact an administrator.');
        return;
    }

    tellPlayer(player, '&eThis batch-processing machine is not configured yet.');
}
