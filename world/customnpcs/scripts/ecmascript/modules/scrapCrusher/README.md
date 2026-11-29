# Scrap Crusher

Attach scrap_crusher_npc.js to an NPC (an invisible NPC can represent a crusher). Right-click while holding scrap. The entire held stack is processed together, rounding each metal down. Output grit is given to the player; overflow is dropped. No output means the input is retained. Configured output items cannot be crushed again.

The output list in config.json contains item IDs with metadata. Each must have a positive, single-metal ore composition in globals/global_prices.json, with only one output per metal. The same file supplies input compositions; no separate recipes or prices are maintained. Unsupported metals and fractional remainders are lost when processing succeeds. This version does not change global values, charge fees, check ownership, or integrate onboarding. Uranium grit is not currently accepted by either scrap buyer.

## Testing

On branch 149-scrap-metal-crushing, attach the script to a test NPC and reload scripts. Hold 10 mts:mtsofficialpack.processor items and interact: with current values expect 8 copper, 20 gold, 1 silver and 2 aluminum grit. One processor yields 2 gold grit only. One mts:mtsofficialpack.sparkplug yields nothing and is retained; 10 yield 4 steel and 1 nickel grit. Check empty hand, unpriced items, grit input, and inventory overflow. Test on a disposable inventory because processing destroys the input.
