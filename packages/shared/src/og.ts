/**
 * The preview image and the icon of both apps (spec 021), drawn once. `next/og` renders an element tree; this
 * file builds that tree as plain `{ type, props }` objects, which the renderer accepts, so the package needs
 * neither React nor JSX. Colours come from the design tokens (spec 017): light page, ink rules, one timing screen.
 *
 * Type is whatever `next/og` ships (Geist): Archivo exists here only as a variable web font, which the renderer
 * cannot read. The renderer lays out with flexbox only, and every box with several children must say so.
 */

import { DESIGN_TOKENS } from "./design-tokens.js";
import { SITE_NAME } from "./site-meta.js";

const c = DESIGN_TOKENS.color;

export const OG_SIZE = { width: 1200, height: 630 } as const;

type Style = Record<string, string | number>;

export interface OgNode {
  type: string;
  props: { style?: Style; children?: OgNode | string | Array<OgNode | string> };
}

function box(style: Style, children?: OgNode | string | Array<OgNode | string>): OgNode {
  return {
    type: "div",
    props: { style: { display: "flex", ...style }, ...(children ? { children } : {}) },
  };
}

/** The kerb: alternating red and white blocks, the one decoration of the design. */
function kerb(blocks: number, width: number, height: number): OgNode {
  return box(
    { flexDirection: "row" },
    Array.from({ length: blocks }, (_, i) =>
      box({ width, height, backgroundColor: i % 2 === 0 ? c.accent : c.surface }),
    ),
  );
}

// The renderer sizes boxes from their content, so the screen and its bars carry explicit widths.
const PAD = 64;
const TEXT_WIDTH = 620;
const SCREEN_WIDTH = OG_SIZE.width - 2 * PAD - TEXT_WIDTH;
const SCREEN_PAD = 20;
const TRACK_WIDTH = SCREEN_WIDTH - 2 * SCREEN_PAD - 64 - 8 - 16 - 20;

/** One row of the timing tower: position, team bar, a bar in a timing colour. No names, no invented numbers. */
function towerRow(position: number, share: number, colour: string): OgNode {
  return box(
    {
      flexDirection: "row",
      alignItems: "center",
      width: SCREEN_WIDTH - 2 * SCREEN_PAD,
      height: 64,
      backgroundColor: c["screen-2"],
    },
    [
      box(
        { width: 64, justifyContent: "center", color: c["screen-fg"], fontSize: 34 },
        String(position),
      ),
      box({ width: 8, height: 40, backgroundColor: colour }),
      box({ width: TRACK_WIDTH, height: 40, marginLeft: 16, backgroundColor: c["screen-line"] }, [
        box({ width: Math.round(TRACK_WIDTH * share), height: 40, backgroundColor: colour }),
      ]),
    ],
  );
}

export interface OgCardText {
  /** What the app is, in a few words. */
  headline: string;
  /** One supporting sentence. */
  line: string;
  /** The host shown at the bottom, e.g. `f1-project-zeta.vercel.app`. */
  host: string;
}

/** The 1200 × 630 preview card. */
export function ogCardMarkup({ headline, line, host }: OgCardText): OgNode {
  return box(
    {
      width: OG_SIZE.width,
      height: OG_SIZE.height,
      flexDirection: "column",
      backgroundColor: c.bg,
      color: c.fg,
    },
    [
      box({ flexDirection: "row", alignItems: "center", padding: `44px ${PAD}px 24px` }, [
        kerb(4, 18, 22),
        box({ marginLeft: 20, fontSize: 34, letterSpacing: -0.5 }, SITE_NAME),
      ]),
      box({ height: 6, marginLeft: PAD, marginRight: PAD, backgroundColor: c["border-strong"] }),
      box(
        { flexDirection: "row", flexGrow: 1, padding: `40px ${PAD}px 0`, alignItems: "flex-start" },
        [
          box({ flexDirection: "column", width: TEXT_WIDTH, paddingRight: 40 }, [
            box({ fontSize: 76, lineHeight: 1.04, letterSpacing: -2.5 }, headline),
            box({ marginTop: 28, fontSize: 30, lineHeight: 1.35, color: c.muted }, line),
          ]),
          box(
            {
              flexDirection: "column",
              width: SCREEN_WIDTH,
              padding: SCREEN_PAD,
              borderRadius: 8,
              backgroundColor: c.screen,
            },
            [
              towerRow(1, 0.86, c["screen-best"]),
              box({ height: 10 }),
              towerRow(2, 0.64, c["screen-pos"]),
              box({ height: 10 }),
              towerRow(3, 0.47, c["screen-warn"]),
            ],
          ),
        ],
      ),
      box(
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: `0 ${PAD}px 40px`,
        },
        [box({ fontSize: 28, color: c.muted }, host), kerb(10, 28, 18)],
      ),
    ],
  );
}

/** The icon: three kerb blocks on ink. Square, any size. */
export function iconMarkup(size: number): OgNode {
  const pad = Math.round(size * 0.16);
  const block = Math.floor((size - 2 * pad) / 3);
  return box(
    {
      width: size,
      height: size,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c["border-strong"],
      borderRadius: Math.round(size * 0.12),
    },
    [
      box({ flexDirection: "row" }, [
        box({ width: block, height: block * 2, backgroundColor: c.accent }),
        box({ width: block, height: block * 2, backgroundColor: c.surface }),
        box({ width: block, height: block * 2, backgroundColor: c.accent }),
      ]),
    ],
  );
}
