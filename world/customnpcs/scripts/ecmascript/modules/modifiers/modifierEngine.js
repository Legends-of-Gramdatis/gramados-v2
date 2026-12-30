load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_chat.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_modifiers.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_currency.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_logging.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_item_ownership.js');

load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_loot_tables.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_region.js');
load('world/customnpcs/scripts/ecmascript/gramados_utils/utils_quests.js');

load('world/customnpcs/scripts/ecmascript/modules/grafting/citrus.js');

var API = Java.type('noppes.npcs.api.NpcAPI').Instance();

// Each physical item owns its charges and timestamp, even when originally stacked.
function replace_used_modifier(player, original, replacement) {
    if (replacement) replacement.setStackSize(1);
    if (original.getStackSize() <= 1) {
        player.setMainhandItem(replacement);
        return;
    }
    original.setStackSize(original.getStackSize() - 1);
    player.setMainhandItem(original);
    if (replacement && !player.giveItem(replacement)) player.dropItem(replacement);
}

function modifier_play_sound(player, sound) {
    API.executeCommand(player.getWorld(), '/playsound customnpcs:magic.' + sound + ' player @a ' +
        player.getPos().getX() + ' ' + player.getPos().getY() + ' ' + player.getPos().getZ() + ' 1 1');
}

function modifier_finish_successful_use(player, item, now) {
    var nbt = item.getItemNbt();
    var tag = nbt.getCompound('tag');
    tag.setDouble('modifier_last_used_at', now);
    var uses = tag.getInteger('modifier_uses_before_depletion');
    if (uses > 0) {
        tag.setInteger('modifier_uses_before_depletion', uses - 1);
    } else if (tag.getString('modifier_on_depletion') === 'disappear') {
        return null;
    } else {
        tag.setBoolean('modifier_depleted', true);
        nbt.setString('id', tag.getString('modifier_broken_item_id'));
        nbt.setShort('Damage', tag.getInteger('modifier_broken_item_damage'));
    }
    nbt.setCompound('tag', tag);
    return refresh_modifier_presentation(player.getWorld().createItemFromNbt(nbt));
}

function modifier_recharge(player, item, original, block) {
    var tag = item.getItemNbt().getCompound('tag');
    if (tag.getString('modifier_on_depletion') !== 'break') return;
    if (!block || block.getName() !== 'minecraft:chest') {
        tellPlayer(player, '&6Use this depleted modifier on a chest with Arcade Tokens to recharge.');
        return;
    }
    var container = block.getContainer();
    var cost = tag.getInteger('modifier_repairs');
    var tokens = 0;
    var slots = [];
    for (var i = 0; i < container.getSize(); i++) {
        var slot = container.getSlot(i);
        if (!slot.isEmpty() && isArcadeToken(slot)) {
            tokens += slot.getStackSize();
            slots.push(i);
        }
    }
    if (tokens < cost) {
        tellPlayer(player, '&cNot enough Arcade Tokens: need ' + cost + ', found ' + tokens + '.');
        return;
    }
    // Prepare the exact repaired item before consuming any currency.
    var repaired = repair_modifier_item(player, item);
    var needed = cost;
    for (var j = 0; j < slots.length && needed > 0; j++) {
        var tokenStack = container.getSlot(slots[j]).copy();
        var taken = Math.min(needed, tokenStack.getStackSize());
        needed -= taken;
        tokenStack.setStackSize(tokenStack.getStackSize() - taken);
        container.setSlot(slots[j], tokenStack.getStackSize() ? tokenStack : null);
    }
    replace_used_modifier(player, original, repaired);
    tellPlayer(player, '&aModifier recharged for ' + format_arcade_token_count(cost) + '&a.');
    logToFile('modifiers', '[modifiers.repair] player=' + player.getName() + ' effect=' + tag.getString('modifier_effect') + ' costTokens=' + cost);
    modifier_play_sound(player, 'charge');
}

function modifier_admin_create(player, item, block) {
    var offhand = player.getOffhandItem();
    if (offhand.isEmpty() || offhand.getName() !== 'mts:ivv.idcard_seagull') return false;
    if (get_modifier_config_entry(item.getItemNbt().getCompound('tag').getString('modifier_effect'))) return false;
    if (!block || block.getName() !== 'minecraft:chest') return false;
    var container = block.getContainer();
    var config = loadJson(MODIFIERS_CFG_PATH);
    for (var i = 0; i < container.getSize(); i++) {
        var slot = container.getSlot(i);
        if (slot.isEmpty() || slot.getName() !== 'minecraft:name_tag') continue;
        var name = slot.getDisplayName();
        if (name === 'all') {
            // Build first so invalid config cannot leave a cleared chest.
            var generated = [];
            for (var e = 0; e < config.effects.length && e < container.getSize(); e++) {
                var base = player.getWorld().createItem(config.items.itemId, 0, 1);
                generated.push(create_modifier_item_stack(player.getWorld(), base, {type: config.effects[e].type}));
            }
            for (var c = 0; c < container.getSize(); c++) container.setSlot(c, c < generated.length ? generated[c] : null);
            tellPlayer(player, '&aCreated ' + generated.length + ' of ' + config.effects.length + ' configured modifiers.');
            return true;
        }
        var alias = get_modifier_legacy_entry(name);
        var effect = alias ? alias.effect : name;
        if (!get_modifier_config_entry(effect)) continue;
        var baseItem = player.getWorld().createItem(config.items.itemId, 0, 1);
        var result = effect === 'loot_load' ? create_modifier_item_stack(player.getWorld(), baseItem, {type: effect}) : modifier_create_legacy_preset(player, baseItem, name, 'break');
        // Blank carriers are consumed one at a time, including stacked carriers.
        replace_used_modifier(player, item, result);
        tellPlayer(player, '&aCreated modifier: ' + effect);
        return true;
    }
    return false;
}

function broken(event) {
    if (isOrchardGrafter(event.player.getMainhandItem())) event.setCanceled(true);
}

function interact(event) {
    var player = event.player;
    var original = player.getMainhandItem();

    // Cancel before any early return, including an empty main hand with an offhand cutting.
    if (event.type === 2) {
        var offhand = player.getOffhandItem();
        var hasCutting = isCitrusCutting(offhand);
        if (hasCutting || isCitrusCutting(original)) {
            if (event.isCanceled() || !event.isCancelable()) return;
            event.setCanceled(true);
            if (!hasCutting || !isOrchardGrafter(original)) return;
            var tool = original.copy(), cutting = offhand.copy();
            if ((getItemOwnerUUID(tool) && !isItemOwnedBy(tool, player)) ||
                (getItemOwnerUUID(cutting) && !isItemOwnedBy(cutting, player))) return;
            graftCitrus(player, event.target, tool, cutting);
            return;
        }
    }

    if (original.isEmpty() || original.getName() === 'customnpcs:npcscripter' || isCrateKey(original)) return;

    var isModifier = is_modifier(original) || is_old_modifier(original);

    if (isModifier && event.isCancelable()) {
        event.setCanceled(true);
    }

    var inspection = original.copy();
    if (getItemOwnerUUID(inspection) !== null && !isItemOwnedBy(inspection, player)) {
        if (is_modifier(original) || is_old_modifier(original)) tellPlayer(player, '&cThis modifier belongs to another player.');
        return;
    }
    var trace = player.rayTraceBlock(5, true, false);
    var block = trace.getBlock();
    if (modifier_admin_create(player, original, block)) return;
    if (!isModifier) return;
    var item = update_old_modifier_to_new(original.copy(), player);
    item.setStackSize(1);
    var tag = item.getItemNbt().getCompound('tag');
    var entry = get_modifier_config_entry(tag.getString('modifier_effect'));
    if (tag.getBoolean('modifier_depleted')) {
        modifier_recharge(player, item, original, block);
        return;
    }
    if (block && block.getName() !== 'minecraft:air') return;
    var now = Date.now();
    var cooldown = tag.getInteger('modifier_cooldown_seconds');
    var lastUsed = tag.has('modifier_last_used_at') ? tag.getDouble('modifier_last_used_at') : null;
    if (lastUsed !== null && now - lastUsed < cooldown * 1000) {
        tellPlayer(player, '&eModifier cooldown: ' + Math.ceil((lastUsed + cooldown * 1000 - now) / 1000) + ' seconds remaining.');
        return;
    }
    var values = get_modifier_item_values(tag);
    if (values.requiredRegion && !isPlayerInRegion(player, values.requiredRegion)) {
        tellPlayer(player, '&cYou cannot use this modifier here. Required region: &e' + values.requiredRegion);
        return;
    }
    var success;
    var lootReward = null;
    var replacement;
    if (entry.type === 'loot_load') {
        lootReward = prepare_modifier_loot(player, values.lootTables);
        if (!lootReward) {
            tellPlayer(player, '&eNo loot available. Your modifier was not used.');
            return;
        }
        replacement = modifier_finish_successful_use(player, item, now);
        if (!commitLootTablePull(lootReward.pull)) return;
        success = true;
    } else if (entry.behavior === 'timed') {
        success = apply_passive_modifier_type(player, entry.type, values);
        if (!success) tellPlayer(player, '&eThis modifier effect is already active.');
    } else if (entry.behavior === 'instant') {
        success = apply_active_modifier_type(player, entry.type, values.radius);
        if (!success) tellPlayer(player, '&eNothing changed. Your modifier was not used.');
    }
    if (!success) return;
    replace_used_modifier(player, original, lootReward ? replacement : modifier_finish_successful_use(player, item, now));
    if (lootReward) {
        for (var i = 0; i < lootReward.rewards.length; i++) {
            if (!player.giveItem(lootReward.rewards[i])) player.dropItem(lootReward.rewards[i]);
        }
    }
    tellPlayer(player, '&aModifier activated: ' + get_modifier_display_name(entry.type, values));
    logToFile('modifiers', '[modifiers.use] player=' + player.getName() + ' effect=' + entry.type + ' parameters=' + JSON.stringify(values));
    modifier_play_sound(player, 'shot');
    if (values.completeQuestId !== undefined) {
        complete_quest_objectives(player, values.completeQuestId);
    }
}

function logout(event) {
    freeze_passive_modifiers(event.player);
}

function login(event) {
    var player = event.player;
    unfreeze_passive_modifiers(player);
    var modifiers = get_players_passive_modifiers(player);
    if (!modifiers.length) return;
    tellPlayer(player, '&ePassive modifiers active:');
    for (var i = 0; i < modifiers.length; i++) tellPlayer(player, '&7- ' + format_passive_modifier_presentation(player, modifiers[i]));
}
