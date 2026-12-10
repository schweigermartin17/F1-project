# 021 – Motion and modern components

## Why

The owner likes the new direction but wants more of it: the site is still static. Racing is movement, and the
sport's own graphics (start lights, timing towers that fill row by row, a lap being drawn) are a vocabulary the
pages do not use yet.

## What

- **US-1** As a visitor I get one orchestrated moment when a page opens: the start lights come on, go out, and the
  page's headline is there.
- **US-2** As a visitor I see data arrive the way it does on a broadcast: the timing tower fills row by row, figures
  count up, bars grow, the circuit and the race lines are drawn.
- **US-3** As a visitor I use controls that feel current: segmented controls with a sliding marker, an explanation
  that opens smoothly, a progress line while scrolling.
- **US-4** As a visitor who asked the system for reduced motion I get none of it, and lose no content.

## Acceptance

1. Motion answers a cause: page load (once), an element entering the view (once), or the visitor's action. Nothing
   loops forever except the lap marker on the circuit and the live indicators that already did.
2. Every animated value is rendered in its final state on the server, so the page is complete without JavaScript and
   for crawlers.
3. `prefers-reduced-motion` switches all of it off.
4. The components live in one package used by both apps; no animated component is duplicated.
5. All existing tests pass.

## Out of scope

3D, WebGL backgrounds, scroll hijacking, page-transition frameworks. A linked collection of design skills was read as
reference for the Motion library; its Tailwind-based component kits do not fit this code base (CSS modules, own
tokens) and its generator scripts were not run.
