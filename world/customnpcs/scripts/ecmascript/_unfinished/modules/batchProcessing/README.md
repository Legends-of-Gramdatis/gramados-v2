# Batch Processing Module

This unfinished module provides a reusable, GUI-less batch machine for CustomNPCs. Its first profile is a terracotta kiln. A machine stores only its selected profile and runtime state; profiles and recipe definitions stay shared in `config.json`.

## Configuration

- `MachineProfiles` defines each machine profile and its ordered `AllowedRecipes`.
- Each entry in `Recipes` describes **one batch**: input item and count, output item and count, fuel units, maximum batches, firing time, and cooling time.
- The first accepted input batch selects the recipe. A machine cannot mix recipe batches. Each interaction accepts exactly one complete batch and leaves the rest of the held stack with the player.
- `FuelItems` maps item and damage values to fuel units. One coal or charcoal is 1 unit; a coal block is 10 units. The kiln holds up to 10 units.
- `FireLighters` lists ignition items and their durability cost.
- The kiln processes its full load in 2 minutes of firing and 30 seconds of cooling. It requires fuel for every loaded batch before ignition; those units are consumed when firing starts.
- The repeating timer checks every 100 ticks (about 5 seconds at normal server TPS). Processing pauses while the NPC is unloaded and resumes from stored remaining ticks when it loads again.
- Skin URLs follow `SkinBaseUrl + <recipe> + "_" + <batch_count> + "_" + <status> + ".png"`. An empty machine uses `empty_0_idle`; active statuses are `idle`, `firing`, `cooling`, and `ready`.

The starter kiln includes vanilla brick and hardened-clay recipes. Add further recipes by adding a complete one-batch definition and referencing its ID from a profile. No default profile is assigned: staff configure an NPC using the Seagull ID card in the offhand and the supplied profile item in the main hand. A barrier clears the profile without clearing machine contents; profile changes are refused while the machine has batches or output.

## NPC behavior

- No profile: initialization does nothing; player interaction asks staff to configure the machine.
- Empty hand: show current status, or collect up to one stack of finished output when ready.
- Fuel item: add as many whole items as fit the configured unit capacity.
- Recipe input: accept one complete batch while idle, respecting the recipe limit and the no-mixing rule.
- Firelighter: start only when the machine has batches and enough fuel for all of them.
- Firing/cooling: advance on the timer while loaded and update the skin on state changes.


## Sound and particles

Each machine profile defines its `Effects`. Sound IDs, volume and pitch are set per event in `Sounds`. The firing sound plays occasionally on the processing timer. Input, fuel, ignition, failed ignition, cooling, completion and collection have their own sounds.

The particle timer runs during firing and cooling and stops when the machine is ready. It emits flames at the opening and smoke at the vent while firing. Cooling smoke is intermittent. Particle calls are skipped when no players are within 24 blocks.

`FlameFrontOffset` places firing flames in front of the NPC in blocks. `FlameRadius` sets how far they spread to either side. `FrontOffset` places the other effects along the NPC's facing direction in blocks. `OpeningHeight` and `VentHeight` are measured from the NPC's feet. Adjust these values to match the skin and NPC size. Keep the kiln's facing direction fixed in its NPC settings for the effects to stay aligned with the build.
