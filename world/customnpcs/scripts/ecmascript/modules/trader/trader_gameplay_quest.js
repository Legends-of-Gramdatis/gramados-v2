var TraderEvent = Java.type('noppes.npcs.api.event.RoleEvent$TraderEvent');

function role(event) {
    if (!(event instanceof TraderEvent)) return;

    var action = event.npc.getStoreddata().get('gameplay_quest_action');

    if (action) {
        event.player.getTempdata().put('pending_trade_quest_action', action);
    }
}