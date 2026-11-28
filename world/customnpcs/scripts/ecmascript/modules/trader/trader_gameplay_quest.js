load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_quests.js');

var TraderEvent = Java.type('noppes.npcs.api.event.RoleEvent$TraderEvent');

function role(event) {
    if (!(event instanceof TraderEvent)) return;

    var action = event.npc.getStoreddata().get('gameplay_quest_action');

    if (action) {
        complete_gameplay_quest(event.player, action);
    }
}