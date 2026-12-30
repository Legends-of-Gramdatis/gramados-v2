# Citrus grafting

The existing modifiers player tab loads this feature. Reload the player scripts after installing the branch. There is no new tab or tick handler.

## Record one tree

1. Attach `single_use/record_citrus_tree.js` to a CustomNPCs scripted item. In creative mode in the Overworld, hold it with the Seagull ID card in your offhand.
2. Right-click two opposite ground corners around **one complete tree**. Include every hanging fruit and exclude neighbouring fruit. The inclusive X/Z rectangle can be up to 9 × 9 blocks. Ground heights can differ.
3. Right-click the trunk. The tool finds the lowest consecutive block of the same ID and metadata, then scans from there through six blocks above it. Check the particles and count. A missing fruit on the reference tree would be missing from the template too.
4. Sneak-right-click that trunk to save or replace the template. Sneak-right-click elsewhere to discard the selection.

The recorder writes `world/customnpcs/scripts/data/citrus_tree.json`. Keep that generated file with the server data and commit it if other servers should use this design. It contains the trunk ID, metadata and one [dx, dy, dz] per fruit relative to the trunk base. It contains no absolute coordinates, fruit stages or species. The player script reads it at graft time. One template serves the whole map, including quarter-turn rotations.

## Give test items

Use these commands in Minecraft 1.12.2. Only the marked variants have grafting behaviour. The species comes from the sapling ID through `data/sapling_to_tree.json`.

```text
/give @p forestry:grafter 1 0 {orchard_grafter:1b,display:{Name:"Orchard Grafter"}}
/give @p forestry:grafter_proven 1 0 {orchard_grafter:1b,display:{Name:"Proven Orchard Grafter"}}
/give @p harvestcraft:lemon_sapling 4 0 {grafting_cutting:1b,display:{Name:"Lemon Cutting"}}
/give @p harvestcraft:lime_sapling 4 0 {grafting_cutting:1b,display:{Name:"Lime Cutting"}}
/give @p harvestcraft:orange_sapling 4 0 {grafting_cutting:1b,display:{Name:"Orange Cutting"}}
/give @p harvestcraft:grapefruit_sapling 4 0 {grafting_cutting:1b,display:{Name:"Grapefruit Cutting"}}
```

## Graft a tree

Harvest first. Hold the grafter in your main hand and a cutting in your offhand, then right-click the trunk. One cutting and one durability point change all matched fruit to stage zero. The trunk and leaves stay intact. The plot must be owned, and you must be its owner or a trusted player. The trunk base, click and fruit must all be in field cuboids of the same highest-priority region. Equal-priority conflicts, incomplete or ambiguous matches and unchanged species cost nothing.

Marked grafters cannot break blocks. A marked cutting in either hand reserves block right-clicks for grafting. Put the cutting away to use chests and other blocks.

## Verification

Run `node scripts_backend/tests/citrus.test.js` from the repository root. The fixture mocks the player and world. On the server, check native leaf breaking, placement on dirt in both hands, a graft beside a plot boundary, natural regrowth and the last use of a grafter. Compare with unmarked items.
