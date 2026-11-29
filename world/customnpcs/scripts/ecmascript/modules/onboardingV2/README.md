# Onboarding V2

Native CustomNPCs quests guide new players through arrival (162), accommodation (176–179), economy (180–185) and recycling (186–190). Quest and dialogue definitions live under `world/customnpcs/quests/Onboarding/` and the `Onboarding ...` dialogue categories.

## Runtime

- `onboarding_main.js` starts the first quest on login when no V2 record or first quest exists, and handles dynamic quest turn-in rewards.
- `onboarding_state_hotel.js` assigns or reuses a hotel room and supplies its region-restricted furniture package.
- `onboarding_config.json` defines the first and hotel quest IDs, office position, welcome message, emote rewards and Dynmap waypoint rewards.
- `gramados_utils/utils_onboarding_v2.js` stores per-player records in `world/customnpcs/scripts/data_auto/onboardingV2/<UUID>.json`.
- `data/gameplay_quests.json` maps gameplay actions to native quest objectives through `utils_quests.js`. Keep gameplay scripts independent of onboarding quest IDs.

## Testing and migration

Use `single_use/dev_reset_onboarding_v2.js`, reset the native Onboarding quest category separately, and reconnect to test from the beginning. Existing hotel ownership is retained. Test quest rewards, home and money commands, both scrap sales in either order, and waypoint links.

V1 scripts are retired. `onboarding_migration.js` migrates players on login before normal initialization. Preserve `data_auto/onboarding/` and `data_auto/onboarding_data.json` as read-only sources. UUID records take precedence over the old name-keyed file. Existing V2 records are untouched; players without either legacy record start the full V2 tutorial.

`legacyPhaseQuests` maps V1 phases to native quest IDs. Earlier phases are silently finished using `player.finishQuest`, which was tested in-game to give no rewards or quest events. The current phase starts at its first unfinished quest; phase 0 alone teleports to the office. Phase 4 or higher finishes all mapped quests without starting another. Partial phases may redistribute rewards when played normally. The V2 record stores `migration.fromVersion` and `migration.legacyPhase` after successful migration.

Test with legacy phases 0–4, both storage formats, no legacy record, and an existing V2 record. Verify quest history, active quest, rewards, position and a second login. Resetting V2 data alone does not bypass legacy migration.

## Extending the questline

`questContinuations` is an empty array until a new onboarding phase is released. For each new phase, set the previous terminal quest's native `NextQuestId` to the new first quest, and add a continuation entry. For example, if Phase 4 starts with quest 191:

```json
"questContinuations": [
    {
        "completedQuestId": 190,
        "nextQuestId": 191
    }
]
```

On login, existing V2 players and successfully initialized or migrated players receive the next quest if the prerequisite is finished and the next quest is neither active nor finished. Native chaining handles players completing the previous phase normally. Keep continuation entries for earlier releases so returning players can resume even if they missed several updates. Do not extend `legacyPhaseQuests` beyond V1 phases 0–3.

Test with the prerequisite unfinished, finished with the next quest absent, finished with the next quest active, and both quests finished. Reconnect to verify no duplicate starts. Also test a completed V1 player migrating after a new phase is released.
