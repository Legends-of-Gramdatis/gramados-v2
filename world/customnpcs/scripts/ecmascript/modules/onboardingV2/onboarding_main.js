load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_onboarding_v2.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_logging.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_emotes.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_dynmap.js');

load('world/customnpcs/scripts/ecmascript/modules/onboardingV2/onboarding_state_hotel.js');

load('world/customnpcs/scripts/ecmascript/modules/onboardingV2/onboarding_migration.js');

load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_quests.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_jobs.js');

var ONBOARDING_V2_CONFIG_PATH = 'world/customnpcs/scripts/ecmascript/modules/onboardingV2/onboarding_config.json';

function onboarding_continue_questline(player, config) {
    var continuations = config.questContinuations;

    for (var i = 0; i < continuations.length; i++) {
        var entry = continuations[i];

        if (!player.hasFinishedQuest(entry.completedQuestId)) continue;
        if (player.hasFinishedQuest(entry.nextQuestId)) continue;
        if (player.hasActiveQuest(entry.nextQuestId)) continue;

        player.startQuest(entry.nextQuestId);

        if (player.hasActiveQuest(entry.nextQuestId)) {
            logToFile('onboarding', 'Player ' + player.getName() +
                ' continued onboarding with quest ' + entry.nextQuestId);
        }
    }
}

function login(event) {
    var player = event.player;
    var config = loadJson(ONBOARDING_V2_CONFIG_PATH);
    if (has_onboarding_v2_data(player)) {
        onboarding_continue_questline(player, config);
        return;
    }

    var legacy = onboarding_load_legacy_data(player);
    if (legacy) {
        onboarding_migrate_legacy_player(player, config, legacy);
        if (has_onboarding_v2_data(player)) onboarding_continue_questline(player, config);
        return;
    }

    if (!player.hasActiveQuest(config.firstQuestId) && !player.hasFinishedQuest(config.firstQuestId)) {
        tellPlayer(player, config.welcomeMessage);
        player.startQuest(config.firstQuestId);
        player.setPosition(config.officePosition.x, config.officePosition.y, config.officePosition.z);
        logToFile('onboarding', 'Player ' + player.getName() + ' started onboarding V2 questline');
    }
    if (!player.hasActiveQuest(config.firstQuestId) && !player.hasFinishedQuest(config.firstQuestId)) return;

    save_onboarding_v2_data(player, {
        name: String(player.getName()),
        uuid: String(player.getUUID())
    });

    onboarding_continue_questline(player, config);
}

function questTurnIn(event) {
    var config = loadJson(ONBOARDING_V2_CONFIG_PATH);
    var questId = event.quest.getId();

    if (questId === config.hotelQuestId) {
        onboarding_complete_hotel_quest(event.player);
    }

    var emotes = config.emoteRewards[questId];

    if (emotes) {
        grantEmotes(event.player, emotes);
    }

    var waypoints = config.waypointRewards[questId];

    if (waypoints) {
        tellPlayer(event.player, '&e:map: Click below to accept a waypoint:');

        for (var i = 0; i < waypoints.length; i++) {
            var waypoint = getMarkerJourneyMapWaypoint(
                waypoints[i].set,
                waypoints[i].marker
            );

            executeCommand(event.player, '/tellraw ' +
                event.player.getName() + ' ' +
                JSON.stringify({text: waypoint}));
        }
    }
}

// Reconcile persistent conditions after native quest chaining and job registration.
// Player tick events are throttled; job data is read only while the employment objective is active.
var onboardingProfessionalLastCheck = {};

function logout(event) {
    delete onboardingProfessionalLastCheck[String(event.player.getUUID())];
}

function tick(event) {
    var player = event.player;
    var uuid = String(player.getUUID());
    var now = player.getWorld().getTotalTime();
    var last = onboardingProfessionalLastCheck[uuid];
    if (last !== undefined && now >= last && now - last < 20) return;
    onboardingProfessionalLastCheck[uuid] = now;
    var config = loadJson(ONBOARDING_V2_CONFIG_PATH);
    var progress = config.professionalProgress;
    if (!progress) return;
    if (player.hasActiveQuest(progress.presentationQuestId)) {
        for (var i = 0; i < progress.presentationCompletionQuestIds.length; i++) {
            if (player.hasFinishedQuest(progress.presentationCompletionQuestIds[i])) {
                complete_gameplay_quest(player, 'workplace_presentation_completed');
                break;
            }
        }
    }
    if (player.hasActiveQuest(progress.employmentQuestId) && getPlayerActiveJobDefinitions(player).length > 0) {
        complete_gameplay_quest(player, 'employment_confirmed');
    }
}
