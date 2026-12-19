# Region processing

Attach `region_processing_npc.js` to a manually configured CustomNPCs slime. Its appearance is managed in the NPC editor.

With the Seagull ID card in the offhand and an empty main hand, interact to receive the configuration tools and NBT-marked shaping tools. Use the profile tool to cycle profiles and the compass to link the highest-priority region at the slime. A barrier with the card clears the profile. Players need interaction permission on the linked region.

The entire linked region is scanned, including all its cuboids. Only blocks matching the selected recipe are removed. A marked tool selects the recipe and takes its configured damage per processed block. Processing stops when the item's own maximum damage is reached and the tool breaks. Items without durability cannot process blocks. Unmarked tools do not work. Use separate regions for separate yards and keep regions small enough to scan during an interaction.

The brick recipe rolls the unfired brick table four times per clay block and has a 50% chance of one extra clay ball. The block recipe returns one clay block and has a 50% chance of an extra roll, weighted 1:9 between a clay block and a clay ball. The weights and chances can be adjusted in the loot tables. The unfired brick is an NBT-tagged vanilla brick placeholder accepted by the kiln's brick input table.
