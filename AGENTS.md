# CustomNPCs scripting

- Read item NBT from a copy of the item stack. Calling `getNbt()` or `getItemNbt()` on a live stack can create empty NBT tags. Inspect copies, then apply intended changes to the original stack.
- Check the boolean returned by `player.giveItem(item)`. If it is false, call `player.dropItem(item)` with the undelivered stack.
- Before adding logic, check `gramados_utils` and existing callers. Reuse shared helpers, especially for permissions. Add missing reusable checks there.
- Keep scripts direct. Assume the required configuration exists. Avoid fallback paths, speculative guards, and read-back or rollback loops around simple block changes.
- Define custom items and their NBT in loot tables. Use `isItemInLootTable` for membership instead of hardcoded item lists. Document the table paths for obtaining the items.
- Keep CustomNPCs JavaScript checks temporary. Do not add test files for these scripts.
- Create and configure badges only in-game using the standard `!badge` commands. Scripts and configuration may reference badge IDs only. Never define, create, or repair badges in code, including when a linked ID is missing.
