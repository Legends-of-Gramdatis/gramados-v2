# Batch Processing Module

This module provides a reusable, GUI-less batch machine for CustomNPCs. Its first profile is a terracotta kiln. A machine stores only its selected profile and runtime state; profiles and recipe definitions stay shared in `config.json`.

## Configuration

- `MachineProfiles` defines each machine profile, its `SkinBaseUrl`, and its ordered `AllowedRecipes`.
- Each entry in `Recipes` describes **one batch**: input, output, failed output, failure percentage, fuel units, maximum batches, firing time, and cooling time. `FailRate` is a percentage from 0 to 100. When cooling finishes, each output item rolls independently against `FailRate`. A failed roll produces one item specified by `FailedOutput.Item` and `FailedOutput.Damage` in place of one successful item. For example, 16 output items at 50% can yield 8 successful and 8 failed items, with the actual split varying per batch.
- The first accepted input batch selects the recipe. A machine cannot mix recipe batches. Each interaction accepts exactly one complete batch and leaves the rest of the held stack with the player.
- `FuelItems` maps item and damage values to fuel units. One coal or charcoal is 1 unit; a coal block is 10 units. The kiln holds up to 10 units.
- `FireLighters` lists ignition items and their durability cost.
- The kiln processes its full load in 2 minutes of firing and 30 seconds of cooling. It requires fuel for every loaded batch before ignition; those units are consumed when firing starts.
- The repeating timer checks every 100 ticks (about 5 seconds at normal server TPS). Processing pauses while the NPC is unloaded and resumes from stored remaining ticks when it loads again.
- Skin URLs follow `SkinBaseUrl + <recipe> + "_" + <batch_count> + "_" + <status> + ".png"`. An empty machine uses `empty_0_idle`; active statuses are `idle`, `firing`, `cooling`, and `ready`.

The starter kiln includes vanilla brick and hardened-clay recipes. Add further recipes by adding a complete one-batch definition and referencing its ID from a profile. No default profile is assigned: staff configure an NPC using the Seagull ID card in the offhand and the supplied profile item in the main hand. A barrier clears the profile when the machine is empty; profile changes are refused while the machine has batches or output.

Staff receive all configured tools by interacting with an empty main hand and the Seagull ID card in the offhand. The region tool links the machine to the highest-priority region at its position. Machines without a linked region deny player interaction. Region permissions and public interaction settings are read live through the region permission record. Linking initializes that record for existing regions. Moving a machine or changing region boundaries does not relink it automatically. The stage tool advances firing to cooling or cooling to ready immediately. It has no effect on idle or ready machines.

## NPC behavior

- No profile: initialization does nothing; player interaction asks staff to configure the machine.
- Empty hand: show current status, or collect up to one stack of finished output when ready.
- Fuel item: add as many whole items as fit the configured unit capacity.
- Recipe input: accept one complete batch while idle, respecting the recipe limit and the no-mixing rule.
- Firelighter: start only when the machine has batches and enough fuel for all of them.
- Firing/cooling: advance on the timer while loaded and update the skin on state changes. Results are saved per batch when cooling completes. Collection combines matching items up to their stack limit and tracks each batch until all of its items have been collected.


## Sound and particles

A machine profile selects an `EffectPresets` entry using `MachineEffects`. Each preset contains particle settings and sounds for `Input`, `Fuel`, `Ignite`, `Firing`, `Cooling`, `Ready`, `Collect`, and `Reject`. The firing sound plays occasionally on the processing timer.

The particle timer runs during firing and cooling and stops when the machine is ready. It emits flames at the opening and smoke at the vent while firing. Cooling smoke is intermittent. Particle calls are skipped when no players are within 24 blocks.

`ParticleOffsetX` and `ParticleOffsetZ` shift the particle origin along the world axes in blocks. Set them to move the opening and vent effects toward the kiln's face. `OpeningHeight` and `VentHeight` are measured from the NPC's feet. `FlameSpread` sets the horizontal spread used by the vanilla particle command during firing. The command uses a random spread, so particles can appear beyond that distance.
