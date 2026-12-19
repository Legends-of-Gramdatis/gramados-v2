# CustomNPCs scripting

- Read item NBT from a copy of the item stack. Calling `getNbt()` or `getItemNbt()` on a live stack can create empty NBT tags. Inspect copies, then apply intended changes to the original stack.
- Check the boolean returned by `player.giveItem(item)`. If it is false, call `player.dropItem(item)` with the undelivered stack.
