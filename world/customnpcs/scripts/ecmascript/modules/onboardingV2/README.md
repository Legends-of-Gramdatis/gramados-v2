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

V1 scripts are retired. Preserve `data_auto/onboarding/` and `data_auto/onboarding_data.json` for migration. Existing-player migration is not implemented yet; do not deploy to the live player population until that is addressed.
