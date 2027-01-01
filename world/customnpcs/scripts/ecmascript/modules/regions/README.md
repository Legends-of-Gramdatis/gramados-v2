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

## Region extensions

A dedicated plot requires ownership of one main property. A shared plot requires an active job and ownership of a property that grants that job. Trusted players can work on purchased plots. Only owners can buy them.

The sign and `!region buy` use the same eligibility check. One eligible property is selected automatically. With several, choose a property in chat. For signs, right-click the original board again to confirm. A locked sign explains what you need.

Once attached, a plot reads ownership, trust, permissions, public settings and listing status from the main property. Manage them through the main property. Each plot keeps its own boundaries, price and signs.

Listing a property with attached plots shows the expected payout and asks for confirmation. Access continues until the sale. The buyer pays for the main property alone. Gramados pays the seller the current value of each attached plot and relists the plots separately. A job ending also releases and reimburses that job's attached plots. Selling a domain releases its plots even if another domain keeps the job active.

### Admin Tips

Creating a region such as `Allenis_AmberDowns_VinorRoad_FernwoodDomainExt_Vineyard1_Field` prompts you to link it when exactly one matching main property exists. A shared name such as `Allenis_AmberDowns_VinorRoad_Ext_Vineyard1_Field` needs manual setup.

Use **Sale Settings** or the following commands with the existing `region.setOwner` permission. Replace `Plot` and `Farm` with region IDs without the `region_` prefix.

| Command | Effect |
| --- | --- |
| `!region extension Plot region Farm` | Require that property |
| `!region extension Plot region here` | Use the main property where you stand |
| `!region extension Plot job 233` | Use the Allenis brewer job and its configured domains |
| `!region extension Plot clear` | Remove the requirement |

Only unowned purchase plots can be configured. Each stores either `requiresRegion` or `requiresJob`. A purchase adds `attachedTo`, the single managing property. A buyback removes that link and preserves the requirement. Use `getRegionSaleStatus` for inherited listing status and `isRegionForSale` for independent purchases.

Developed for the Gramados Minecraft RP server. Special thanks to the server community for their feedback and support.
