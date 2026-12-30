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
