# 021 – Plan

New workspace package `@f1/ui` (React client components, CSS modules, `motion` as the animation library), consumed
by both apps through `transpilePackages`, like `@f1/shared`.

| Component          | What it does                                         | Used for                            |
| ------------------ | ---------------------------------------------------- | ----------------------------------- |
| `StartLights`      | five lights come on one by one, then go out          | page headline, once per load        |
| `CountUp`          | a figure counts to its value when it enters the view | points, hits, facts                 |
| `GrowBar`          | a bar grows to its width when it enters the view     | race winners, feature importance    |
| `Stagger`          | children enter one after another                     | timing tower, podium                |
| `Collapse`         | height animates when content opens or closes         | explanation in the tower            |
| `SegmentedControl` | options with a marker that slides to the chosen one  | session tabs, metric toggle, speeds |
| `ScrollProgress`   | a kerb-striped line that follows the scroll position | both layouts                        |
| `DrawPath`         | an SVG path is drawn when it enters the view         | circuit map                         |

Charts: the position chart draws its lines with CSS (`pathLength=1`, `stroke-dashoffset`), started when it enters the
view and again from a "Rennen abspielen" button.

Server rendering: components render the final value in the markup and animate from a start state only after
hydration (`useInView`, `useReducedMotion`).

## Cost

`motion` adds roughly 30–40 kB gzipped to the client bundle of pages that use it. No runtime service.
