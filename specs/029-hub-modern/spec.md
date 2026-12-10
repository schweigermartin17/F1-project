# 029 – A more modern hub

## Why

Martin on spec 028 (2026-12-10): "much better, but it could look more modern". The content now works; the form
still reads as panels stacked on a page.

## What

- **A stage on every page.** The page opens with one large dark block that carries a soft glow in the sport's
  colour (on the overview: in all four), the title, and the figures that used to sit in a strip of their own.
  On the overview the week board is part of the stage.
- **A countdown** on the overview to the next event of any sport, ticking.
- **A floating navigation**: a rounded bar that hovers over the page, each sport with its mark; on a phone it
  scrolls sideways instead of wrapping into rows.
- **Softer surfaces**: larger radii, a faint light edge, tiles that lift under the pointer and carry a wash of
  their sport's colour.

## Acceptance

1. Text on the stage keeps a contrast of at least 4.5:1; the glow never sits behind small text at full strength.
2. The countdown shows the event's date and time without scripts and never causes a hydration mismatch.
3. `prefers-reduced-motion` stops the glow's drift and the lift.
4. The navigation is reachable by keyboard and marks the current page; nothing overflows at 390 px.
5. The two Formula 1 sites are unchanged.
