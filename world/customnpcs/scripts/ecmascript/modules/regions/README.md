# Region valuation

After `!region create`, click **Valuation**. For an existing region, open **Sale Settings → Valuation** from `!region info <name>`. **Set** and **Clear** suggest commands for individual fields. Editing uses the same `region.setPrice` permission as manual pricing.

To enter everything at once, use the region ID in place of `Grove`.

```text
!region setValuation Grove -landValue:100G -landSurface:1000 -housing:100 -farmland:600 -infrastructure:50 -workplace:40
```

This example gives **16,900 G**. The local value is in grons per square block. A number without a suffix is in grons. Use `80G50C` for 80.50 G.

| Area | Share of local value per square block |
| --- | ---: |
| `landSurface` | 2% |
| `housing` | +98% |
| `farmland` | +1% |
| `infrastructure` | +18% |
| `workplace` | +90% |

Count the full plot in `landSurface`, including ground beneath improvements. Each improvement adds its own share. The calculation rounds once to the nearest cent after summing all contributions.

## Editing

```text
!region setValuation Grove -farmland:550 -workplace:60
!region setValuation Grove -housing:clear
```

- Only supplied fields change. Areas are whole square blocks. Zero is an explicit value. Clearing a field removes it from the saved data.
- The region stores the supplied fields under `valuation`, with `landValue` in cents. Regions without any entries have no `valuation` field.
- With both `landValue` and `landSurface` set, editing the valuation updates the purchase price and linked signs. If either is missing, the current price stays unchanged.
- `!region setPrice` remains available for manual prices. The next valuation edit with both inputs set recalculates the price.
- Rental regions can store the figures without changing rent. Switching to purchase mode applies the calculated price if available.

## Trin real estate signs

Place the Trin **For Sale** boards inside a property listed for purchase. Open **Sale Settings → Register Sale Signs** or run `!region registerSaleSigns <name>` with the existing `region.setOwner` permission. This replaces the region's sign list with the boards found in its cuboids. A sign must have one highest-priority region. Register separate orchard extensions individually.

Right-click a registered sign to see the listing. Right-click the same sign again within 15 seconds to buy through `!region buy`. A changed price or seller requires a new confirmation. A successful purchase marks the registered boards Sold, including purchases by command. The new owner can right-click any of them to clear them all.

Withdrawing a listing removes the boards. Relisting restores them at their saved positions, leaving occupied spaces alone. Staff can break a board to unlink it. Register again after adding boards.

This runs in the existing CustomServerTools player tab. Detach the old test item before testing live purchases.

## Region access in scripts

Load `gramados_utils/utils_region.js`. Pass a region ID without the `region_` prefix or pass an already loaded `region.data` to the ownership, trust and listing checks.

- `getRegionAccessType(playerName, region)` returns `owner`, `trusted` or `null`. Use this for job eligibility. Use `isRegionOwner` for owner-only actions.
- `canPlayerInteractInRegion`, `canPlayerBuildInRegion` and `canPlayerAttackInRegion` take a player, region ID and optional loaded data. They also honour public settings and permissions. Processing stations use `canUseRegionMachine(player, regionId)` to check the active machine permission.
- `getRegionAccessData` is for access decisions. Use `loadRegionData` for the stored record when editing prices, coordinates or signs.
