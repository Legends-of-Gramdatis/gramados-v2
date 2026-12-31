# Citrus grafting

The existing modifiers player tab handles grafting and main-hand clicks. The saved template in `data/citrus_tree.json` covers the current 12-fruit canopy. Install `scripts/CitrusCuttings.zs` alongside `scripts/RecipeRemover.zs` and restart the server. CraftTweaker uses it to cancel the separate offhand block click for any item carrying `grafting_cutting:1b`. The modifiers tab also checks loot table membership before grafting. Reloading only the CustomNPCs scripts won’t load this guard.

## Record one tree

1. Attach `single_use/record_citrus_tree.js` to a CustomNPCs scripted item. In creative mode in the Overworld, hold it with the Seagull ID card in your offhand.
2. Right-click two opposite ground corners around **one complete tree**. Include every hanging fruit and exclude neighbouring fruit. The inclusive X/Z rectangle can be up to 9 × 9 blocks. Ground heights can differ.
3. Right-click any log in the trunk. The tool follows consecutive logs of the same ID and metadata upwards to the top log. It scans the selected rectangle from six blocks below that log to six blocks above it. Check the particles and count. A missing fruit on the reference tree would be missing from the template too.
4. Sneak-right-click that trunk to save or replace the template. Sneak-right-click elsewhere to discard the selection.

The recorder writes `world/customnpcs/scripts/data/citrus_tree.json`. Keep that generated file with the server data and commit it if other servers should use this design. The file stores `"anchor": "top_log"`, the trunk ID and metadata, and one `[dx, dy, dz]` per fruit. For example, `[1, -2, 0]` means one block east and two blocks below the top log. Trees with the same canopy share one template regardless of trunk height or quarter-turn rotation.

## Obtain the items

The citrus nursery sells the Orchard Grafter for 30 G and each cutting for 2 G.

## Citrus farmer rewards

The Gramados Citrus Farmer job links to the in-game badge `CitrusFarmer`. Set it up with the standard `!badge` commands. New and current farmers receive the badge and its chat emote on recruitment or job initialization once the badge exists.

- **First Graft** unlocks `:grafter:` on the first successful graft.
- **Branching Out** unlocks `:grafter_proven:` and awards one Proven Orchard Grafter at 50 successful grafts.

Each successful species change while working a job tagged `Farmer_Fruits` counts once. Progress survives job changes. Players who already earned the tool receive the new emotes on login without another tool.

## Staff loot tables

Use the Gramados loot tables under `world/loot_tables/`. Each item has its own pool, so pulling a table once gives its complete set.

- `grafting/proven_grafter.json` gives only the milestone reward.
- `grafting/grafters.json` gives one Orchard Grafter and one Proven Orchard Grafter.
- `grafting/citrus_cuttings.json` gives one cutting each of lemon, lime, orange and grapefruit. Each sapling maps to its fruit in `data/sapling_to_tree.json`.

## Graft a tree

Harvest first. Hold the grafter in your main hand and a cutting in your offhand, then right-click the trunk. One cutting and one durability point change all matched fruit to stage zero. The trunk and leaves stay intact. The region must allow you to interact through ownership, trust, public interaction or a permission grant, including admin permissions. The top log, clicked log and fruit must all be in field cuboids of the same highest-priority region. Equal-priority conflicts, incomplete or ambiguous matches and unchanged species cost nothing.

Marked grafters cannot break blocks. A marked cutting in either hand reserves block right-clicks for grafting. Put the cutting away to use chests and other blocks.
