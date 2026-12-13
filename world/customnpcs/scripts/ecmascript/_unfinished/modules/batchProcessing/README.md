# Batch Processing Module

This is the unfinished foundation for the reusable, GUI-less batch-processing system from [issue #175](https://github.com/Legends-of-Gramdatis/gramados-v2/issues/175). The first intended machine is a kiln; future uses may include other processing machines.

## Current state

The module contains a configuration skeleton and an NPC interaction placeholder. It does not yet load items, consume fuel, start batches, persist machine state, or produce outputs.

## Files

- `config.json` holds machine definitions. It is intentionally empty until the machine configuration schema and first kiln values are implemented.
- `batch_processing_npc.js` is the initial CustomNPCs interaction script. It loads the module configuration and reports that the machine is not configured yet.

No capacities, recipes, durations, fuel IDs, outputs, or visual states are set at this stage.

Developed for the Gramados Minecraft RP server. Special thanks to the server community for their feedback and support.
