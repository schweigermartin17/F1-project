# 017 – Plan

## Direction: "pit wall"

The page is the paper on the pit wall: light, calm, dark ink. The data lives on timing screens: dark panels with the
colour logic of F1 timing (purple = best, green = hit or improvement, yellow = caution). The prediction is a timing
tower, the one loud element; everything around it stays quiet.

| Token      | Value     | Use                                        |
| ---------- | --------- | ------------------------------------------ |
| concrete   | `#eceef0` | page background                            |
| paper      | `#ffffff` | raised rows, inputs                        |
| ink        | `#111418` | text, heavy rules                          |
| tarmac     | `#15181c` | screens (tower, charts)                    |
| kerb       | `#d5231a` | the one accent: current item, links        |
| purple     | `#8b35d6` | best / model                               |
| green      | `#0f8a45` | hit (on light), `#3ddc84` on screens       |
| yellow     | `#e8b400` | caution                                    |

Type: Archivo, one variable family. Headings use its wide cut (`font-stretch: 125%`, weight 800), which echoes the
wide lettering of the sport; body is the normal width. Figures are tabular. No monospace, no all-caps labels.

Layout: left-aligned, 1200 px wide. No card grid. A section starts with a 3 px ink rule and a wide heading. Lists and
tables sit directly on the page with hairlines. Only screens have a background, with a 4 px radius.

```
┌ header: wordmark · Saison · Vorhersage · Live · Architektur ┐
│ ▬▬▬ Saisonrückblick 2026 (wide, large)                      │
│ champion ............ verdict sentence ..................... │
│ ▬▬▬ Abu Dhabi Grand Prix            [round select]          │
│ ┌ screen: timing tower ───────┐  track · weather · schedule │
│ │ 1 ▌HAD ████████████  59 %   │  result vs prediction       │
│ └─────────────────────────────┘                             │
```

## Implementation

- `design-tokens.ts`: new palette, radii, fonts. Kept variable names (`--bg`, `--fg`, `--muted`, `--border`,
  `--accent`, `--surface`, `--pos`, …) so nothing breaks while modules are rewritten; new ones for screens
  (`--screen`, `--screen-fg`, `--screen-muted`, `--screen-line`).
- Font via `next/font/google` (Archivo, `wdth` axis) in both layouts.
- A shared site header component per app (same markup, links to the other app by absolute URL).
- Rewrite of every CSS module; markup changes only where the old structure encodes the card look (medal emoji,
  coloured driver codes, tile grids).
- Charts keep their geometry; they move onto screens, so team colours keep their contrast.

## Cost

None. Fonts are self-hosted by Next at build time.
