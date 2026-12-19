# Batch Processing Module

This module provides a reusable, GUI-less batch machine for CustomNPCs. Its first profile is a terracotta kiln. A machine stores only its selected profile and runtime state; profiles and recipe definitions stay shared in `config.json`.

## Configuration

- `MachineProfiles` defines each machine profile, its `SkinBaseUrl`, and its ordered `AllowedRecipes`.
- Each entry in `Recipes` describes one batch. `BatchSize` is the number of input items, and `InputLootTable` and `OutputLootTable` are paths relative to `world/loot_tables/`. Fuel, capacity and stage durations remain in the recipe.
- Input tables identify accepted items. An entry with `set_nbt` requires an exact NBT match. Entries without it match by ID and damage and accept items with any NBT.
- The machine pulls the output table once per loaded input item when cooling finishes. Use one pool with one roll and weighted item entries to choose one outcome per item. Each pull is independent, so a perfect load is possible. Add a reject as another weighted entry when desired.
- The first accepted input batch selects the recipe. A machine cannot mix recipe batches. Each interaction accepts exactly one complete batch and leaves the rest of the held stack with the player.
- `FuelItems` maps item and damage values to fuel units. One coal or charcoal is 1 unit; a coal block is 10 units. The kiln holds up to 10 units.
- `FireLighters` lists ignition items and their durability cost.
- The kiln processes its full load in 2 minutes of firing and 30 seconds of cooling. It requires fuel for every loaded batch before ignition; those units are consumed when firing starts.
- The repeating timer checks every 100 ticks (about 5 seconds at normal server TPS). Processing pauses while the NPC is unloaded and resumes from stored remaining ticks when it loads again.
- Skin URLs follow `SkinBaseUrl + <recipe> + "_" + <batch_count> + "_" + <status> + ".png"`. An empty machine uses `empty_0_idle`; active statuses are `idle`, `firing`, `cooling`, and `ready`.

The starter kiln includes vanilla brick and hardened-clay recipes. Add further recipes by defining their input and output loot tables, adding a batch definition, and referencing its ID from a profile. The included tables use the current vanilla test items and a single outcome each. For prototypes, add a `set_nbt` function to the relevant entry, using the same NBT tag in shaping and firing tables. No default profile is assigned: staff configure an NPC using the Seagull ID card in the offhand and the supplied profile item in the main hand. A barrier clears the profile when the machine is empty; profile changes are refused while the machine has batches or output.

Staff receive all configured tools by interacting with an empty main hand and the Seagull ID card in the offhand. The region tool links the machine to the highest-priority region at its position. Machines without a linked region deny player interaction. Region permissions and public interaction settings are read live through the region permission record. Linking initializes that record for existing regions. Moving a machine or changing region boundaries does not relink it automatically. The stage tool advances firing to cooling or cooling to ready immediately. It has no effect on idle or ready machines.

## NPC behavior

- No profile: initialization does nothing; player interaction asks staff to configure the machine.
- Empty hand: show current status, or collect all rolled output when ready.
- Fuel item: add as many whole items as fit the configured unit capacity.
- Recipe input: accept one complete batch while idle, respecting the recipe limit and the no-mixing rule.
- Firelighter: start only when the machine has batches and enough fuel for all of them.
- Firing/cooling: advance on the timer while loaded and update the skin on state changes. The rolled output quantities and NBT are saved when cooling completes. One interaction collects the entire load, split into stacks according to each item's stack limit.


## Sound and particles

A machine profile selects an `EffectPresets` entry using `MachineEffects`. Each preset contains particle settings and sounds for `Input`, `Fuel`, `Ignite`, `Firing`, `Cooling`, `Ready`, `Collect`, and `Reject`. The firing sound plays occasionally on the processing timer.

The particle timer runs during firing and cooling and stops when the machine is ready. It emits flames at the opening and smoke at the vent while firing. Cooling smoke is intermittent. Particle calls are skipped when no players are within 24 blocks.

`ParticleOffsetX` and `ParticleOffsetZ` shift the particle origin along the world axes in blocks. Set them to move the opening and vent effects toward the kiln's face. `OpeningHeight` and `VentHeight` are measured from the NPC's feet. `FlameSpread` sets the horizontal spread used by the vanilla particle command during firing. The command uses a random spread, so particles can appear beyond that distance.
