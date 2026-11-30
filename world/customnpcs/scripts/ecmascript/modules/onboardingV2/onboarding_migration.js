load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_onboarding_v2.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_logging.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');

var ONBOARDING_V1_DATA_DIR = 'world/customnpcs/scripts/data_auto/onboarding';
var ONBOARDING_V1_LEGACY_PATH = 'world/customnpcs/scripts/data_auto/onboarding_data.json';

function onboarding_load_legacy_data(player) {
    var path = ONBOARDING_V1_DATA_DIR + '/' + player.getUUID() + '.json';
    if (checkFileExists(path)) return loadJson(path);

    if (checkFileExists(ONBOARDING_V1_LEGACY_PATH)) {
        var data = loadJson(ONBOARDING_V1_LEGACY_PATH);
        return data[player.getName()] || null;
    }

    return null;
}

function onboarding_migrate_legacy_player(player, config, legacy) {
    var phase = parseInt(legacy.phase, 10);
    if (isNaN(phase) || phase < 0) {
        logToFile('onboarding', 'Invalid legacy phase for ' + player.getName());
        return;
    }

    var phases = config.legacyPhaseQuests;
    for (var i = 0; i < phase && phases[i]; i++) {
        var quests = phases[i];
        for (var j = 0; j < quests.length; j++) {
            var questId = quests[j];
            if (!player.hasFinishedQuest(questId)) player.finishQuest(questId);
            if (!player.hasFinishedQuest(questId)) {
                logToFile('onboarding', 'Migration could not finish quest ' + questId + ' for ' + player.getName());
                return;
            }
        }
    }

    var currentQuests = phases[phase];
    if (currentQuests) {
        for (var k = 0; k < currentQuests.length; k++) {
            var currentQuest = currentQuests[k];
            if (player.hasFinishedQuest(currentQuest)) continue;
            if (!player.hasActiveQuest(currentQuest)) {
                player.startQuest(currentQuest);
                if (!player.hasActiveQuest(currentQuest)) {
                    logToFile('onboarding', 'Migration could not start quest ' + currentQuest + ' for ' + player.getName());
                    return;
                }
                if (phase === 0) {
                    tellPlayer(player, config.welcomeMessage);
                    player.setPosition(config.officePosition.x, config.officePosition.y, config.officePosition.z);
                }
            }
            break;
        }
    }

    save_onboarding_v2_data(player, {
        name: String(player.getName()),
        uuid: String(player.getUUID()),
        migration: {
            fromVersion: 1,
            legacyPhase: phase
        }
    });

    logToFile('onboarding', 'Migrated ' + player.getName() + ' from V1 phase ' + phase);
}
