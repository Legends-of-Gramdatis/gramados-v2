# Batch Processing Module

This is the unfinished foundation for the reusable, GUI-less batch-processing system from [issue #175](https://github.com/Legends-of-Gramdatis/gramados-v2/issues/175). The first intended machine is a kiln; future uses may include other processing machines.

## Configuration

- `Recipes` is the shared recipe catalog. Each recipe has its own ID and will define its input, fuel cost, processing durations, outputs, and optional rejects.
- `MachineProfiles` defines machine settings and an `AllowedRecipes` list of recipe IDs. A profile can expose one recipe or several.
- `DefaultMachineProfile` is assigned to an NPC the first time its script initializes.
- The NPC stores the selected profile ID in its internal stored data under `batch_processing_machine_profile`. The profile definition remains in `config.json`, so multiple NPCs can use the same profile.

The terracotta kiln profile currently references brick, hardened-clay, and tile recipes. Recipe contents, capacity, fuel values, durations, outputs, and visual states are placeholders; no production behavior is implemented yet.

## Current state

The NPC script loads the configuration, assigns the default profile if the NPC has none, and displays a placeholder interaction message. It does not yet load items, consume fuel, start batches, persist active batch state, or produce outputs.

## Files

- `config.json` contains the shared recipe catalog and machine profiles.
- `batch_processing_npc.js` contains the initial CustomNPCs interaction script.

Developed for the Gramados Minecraft RP server. Special thanks to the server community for their feedback and support.
