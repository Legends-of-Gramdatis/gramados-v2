load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_quests.js');

function containerClosed(event) {
    var player = event.player;
    var tempdata = player.getTempdata();
    var action = tempdata.get('pending_trade_quest_action');

    if (!action) return;

    tempdata.remove('pending_trade_quest_action');
    complete_gameplay_quest(player, action);
}
