import crafttweaker.event.PlayerInteractBlockEvent;

// CustomNPCs handles the main-hand grafter. Forge can try the offhand separately.
events.onPlayerRightClickBlock(function(event as PlayerInteractBlockEvent) {
    if (event.hand != "OFF_HAND") return;

    val held = event.item;
    if (isNull(held)) return;
    val id = held.definition.id;
    if (id != "harvestcraft:lemon_sapling" && id != "harvestcraft:lime_sapling"
        && id != "harvestcraft:orange_sapling" && id != "harvestcraft:grapefruit_sapling") return;

    val tag = held.tag;
    if (isNull(tag)) return;
    val cutting = tag.grafting_cutting;
    if (!isNull(cutting) && cutting.asBool()) event.cancel();
});
