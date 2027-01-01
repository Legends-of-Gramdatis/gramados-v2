load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js');
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_maths.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_logging.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_date.js");
load("world/customnpcs/scripts/ecmascript/modules/worldEvents/worldEventUtils.js");

var EVENT_MODULE = "world/customnpcs/scripts/ecmascript/modules/worldEvents/";
var eventScripts = {
    april_fools: ["events/aprilFools/2026/fishSwarm.js"],
    easter_egg_hunt: ["toll_sounds.js", "events/easter/easterEggHuntEvent.js"],
    spooktober: ["events/spooktober/spooktoberEvent.js"],
    christmas: ["events/christmas/christmasElfEvent.js"]
};
var tick_counter = 0;
var max_tick_count = 100;

// Load each seasonal module only on its first active callback.
function prepareEvent(id, player) {
    if (!isEventActiveForPlayer(id, player)) return false;
    if (eventScripts[id]) {
        eventScripts[id].forEach(function (path) { load(EVENT_MODULE + path); });
        delete eventScripts[id];
    }
    return true;
}

function init(e) {
    tick_counter = max_tick_count + 1;
    var events = getActiveEventList();
    if (!events.length) return;

    var player = e.player;
    reloadPlayerEventData();
    var names = events.map(function (event) { return event.name; });
    tellPlayer(player, "&6&l[&e&lEvent&6&l] &eActive Events: &a" + names.join("&a, &r") + " &6&l[&e&lEvent&6&l]");

    for (var i = 0; i < events.length; i++) {
        var eventID = events[i].id;
        if (!hasPlayerSkippedEvent(player, eventID) && shouldShowSkipMessage(player)) {
            var skipMessage = "&7If you don't want to participate in the '" + eventID + "' event, you can &9[Skip]{run_command:!event skip " + eventID + "|show_text:$aClick to skip the " + eventID + " event}&r &7this event.";
            skipMessage += " &9[Hide]{run_command:!event showSkipMessage false|show_text:$aClick to stop seeing this message}&r";
            tellPlayer(player, skipMessage);
        }
    }

    if (prepareEvent("easter_egg_hunt", player)) {
        spawnEasterStarterPack(player);
        resetToll();
    }
    if (prepareEvent("christmas", player)) christmas_onPlayerJoin(player);
}

function tick(e) {
    if (!isAnyEventActive()) return;
    var player = e.player;
    if (tick_counter > max_tick_count) {
        tick_counter = 0;
        reloadPlayerEventData();
        var playerName = player.getName();
        // An opt-out during Christmas still needs one cleanup for an existing follower.
        if (isEventActive("christmas") && !eventScripts.christmas &&
            _lastRehomeMs[playerName] && hasPlayerSkippedEvent(player, "christmas")) {
            christmas_onPlayerLogout(player);
        }
        if (prepareEvent("april_fools", player)) {
            var event_player_data = loadPlayerEventData("april_fools", playerName);
            var playerLastSpawnTime = event_player_data.playerLastSpawnTime || 0;
            var playerSpawnIntervals = event_player_data.playerSpawnIntervals || 2 * 60 * 1000; // Default to 2 minutes if not set
            var currentTime = new Date().getTime();
            if (currentTime - playerLastSpawnTime > playerSpawnIntervals) {
                run_aprilfools_event(player, event_player_data);
            }
        }

        if (prepareEvent("easter_egg_hunt", player)) {
            runToll(e);

            if (everyHours(0)) {
                var egg_attempt_count = Math.round(Math.random() * 15) + 10;
                spawnEggSwarm(player, player.getWorld(), egg_attempt_count, 100, true);
            } else if (everyQuarterHours(0)) {
                var egg_attempt_count = Math.round(Math.random() * 7) + 4;
                spawnEggSwarm(player, player.getWorld(), egg_attempt_count, 75, true);
            } else if (everyHours(2)) {
                initToll("hourly");
            } else if (everyQuarterHours(2)) {
                initToll("quarterly");
            }
        }

        if (prepareEvent("spooktober", player)) {
            var pdata = loadPlayerEventData("spooktober", playerName);
            var lastTime = pdata.playerLastSpawnTime || 0;
            if (new Date().getTime() - lastTime >= SPOOKTOBER_CONFIG.spawnIntervalMs) {
                run_spooktober_event(player);
            }
        }
    }
    tick_counter++;

    if (prepareEvent("christmas", player)) christmas_tickFollow(player);
}

function getRandomSpawnInterval() {
    return (10 * 60 * 1000) + Math.floor(Math.random() * (20 * 60 * 1000)); // 10 to 30 minutes
}

function getRandomSpawnIntervalMinutes(minutes_min, minutes_max) {
    return (minutes_min * 60 * 1000) + Math.floor(Math.random() * ((minutes_max - minutes_min) * 60 * 1000));
}

function logout(e) {
    if (prepareEvent("christmas", e.player)) christmas_onPlayerLogout(e.player);
}

function playerJoin(e) {
    var player = e.player;
    if (!prepareEvent("april_fools", player)) return;
    var data = loadPlayerEventData("april_fools", player.getName());
    if (!data.playerLastSpawnTime || Date.now() - data.playerLastSpawnTime > (data.playerSpawnIntervals || 30 * 60 * 1000)) {
        run_aprilfools_event(player, data);
    }
}
