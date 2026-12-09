# 017 – A new look for both sites

## Why

The owner does not like how the sites look. They read as a generic dark dashboard: every block is the same rounded
card, team colours glow as neon text on near-black, headings are small, and nothing on the page says "motor racing"
except the data itself.

## What

- **US-1** As a visitor I recognise within a second that this is about racing, and the page feels made for it.
- **US-2** As a visitor I can read every page in daylight on a phone: dark text on a light page, large enough type.
- **US-3** As a visitor I find the same header, type and colour logic on the predictor and on the dashboard.

## Acceptance

1. One set of tokens in `@f1/shared` drives both apps; no colour literal for surfaces or text in a component.
2. Team colours appear as bars, dots and chart lines, never as body-text colour on the light page.
3. Text contrast is at least 4.5:1; keyboard focus is visible; `prefers-reduced-motion` stops animation.
4. Every page works at 390 px width without horizontal scrolling of the page itself.
5. All existing tests pass; no data or behaviour changes.

## Out of scope

Merging the two apps into one site (sport hub, later); new features.
