/**
 * Shared design vocabulary (Phase 7, Constitution III). The two Next apps each
 * own their components, but colours/spacing/radius/typography come from ONE
 * place so the predictor hub, the dashboard landing and the live page read as a
 * single product (spec D-1).
 *
 * This file is pure data + a stringifier — it imports no CSS and pulls in no
 * runtime. Each app injects `tokensToCssVars()` into a `:root{}` block (in
 * `globals.css` or the layout) so every `var(--…)` resolves to the same value.
 * Existing CSS modules that already use `--bg`/`--fg`/`--accent` inherit the
 * shared values automatically — no per-component change required.
 */

/** Token groups → final CSS custom-property name is `--<group-prefix><key>`. */
export const DESIGN_TOKENS = {
  /**
   * "Pit wall" structure (spec 017) in the colours of Audi's 2026 Singapore livery (spec 022):
   * an ice-blue titanium page with carbon ink; data that needs team colours sits on indigo-black
   * "screens", where those colours keep their contrast.
   */
  color: {
    bg: "#e6e9f6", // page: titanium silver with the livery's ice-blue shimmer
    surface: "#ffffff", // panels, inputs: the body in direct light
    "surface-2": "#eef0f9", // quiet fill: bar tracks, hover, rows inside a panel
    border: "#d5daec", // hairlines
    "border-strong": "#0d1020", // section rules
    fg: "#0d1020", // carbon black, slightly blue
    muted: "#4a5276", // secondary text (6.3:1 on bg)
    accent: "#ca1b27", // Audi red, darkened for text on the page
    "accent-soft": "#b01823", // pressed / hover
    "accent-bright": "#ff4a3d", // Audi red as it glows on the car; fills, never small text on bg
    pos: "#0a6b3a", // hit, improvement (timing green, darkened for the page)
    neg: "#b01823", // miss
    warn: "#735800", // caution (timing yellow, darkened for the page)
    best: "#3438a8", // the model / best: the indigo of the tile pattern
    gold: "#b8860b", // P1
    silver: "#6b7480", // P2
    bronze: "#a0572a", // P3
    screen: "#0b0e1d", // timing screen: the night race, indigo-black
    "screen-2": "#151a31", // rows on a screen
    "screen-line": "#272e4d", // hairlines on a screen
    "screen-fg": "#eef1fb", // text on a screen
    "screen-muted": "#9ba5cc", // secondary text on a screen
    "screen-pos": "#3ddc97", // timing green
    "screen-neg": "#ff6b5e",
    "screen-warn": "#ffd23f", // timing yellow
    "screen-best": "#a3abff", // the pattern under floodlight
  },
  /** 4px spacing scale, named t-shirt sizes for readability in CSS. */
  space: {
    xs: "0.25rem",
    sm: "0.5rem",
    md: "0.75rem",
    lg: "1rem",
    xl: "1.5rem",
    "2xl": "2.5rem",
    "3xl": "4rem",
  },
  radius: {
    sm: "8px",
    md: "12px",
    lg: "20px",
    pill: "999px",
  },
  font: {
    // Archivo is loaded by each app's layout (next/font) and exposed as --font-archivo.
    sans: 'var(--font-archivo), "Archivo", "Helvetica Neue", Arial, sans-serif',
    // Same family; headings switch to its wide cut via `font-stretch` (see globals.css).
    display: 'var(--font-archivo), "Archivo", "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, "SF Mono", "Cascadia Code", "Roboto Mono", monospace',
  },
  shadow: {
    card: "0 1px 2px rgb(13 16 32 / 0.04), 0 10px 30px rgb(13 16 32 / 0.06)",
  },
} as const;

export type DesignTokens = typeof DESIGN_TOKENS;
export type TokenGroup = keyof DesignTokens;

/** `color` → `--`, everything else → `--<group>-` (so `space.lg` → `--space-lg`). */
function prefixFor(group: TokenGroup): string {
  return group === "color" ? "--" : `--${group}-`;
}

/**
 * Flatten the token tree into `["--name", "value"]` pairs. Pure + deterministic
 * (insertion order), so a snapshot test can pin the exact variable list.
 */
export function tokenCssVarPairs(): Array<readonly [string, string]> {
  const pairs: Array<readonly [string, string]> = [];
  for (const group of Object.keys(DESIGN_TOKENS) as TokenGroup[]) {
    const prefix = prefixFor(group);
    for (const [key, value] of Object.entries(DESIGN_TOKENS[group])) {
      pairs.push([`${prefix}${key}`, value] as const);
    }
  }
  return pairs;
}

/**
 * Render the tokens as the body of a `:root{}` block (no selector, just the
 * declarations) so an app can inline it once. Example:
 *   `<style>{`:root{${tokensToCssVars()}}`}</style>`
 * or paste the output straight into `globals.css`.
 */
export function tokensToCssVars(): string {
  return tokenCssVarPairs()
    .map(([name, value]) => `${name}: ${value};`)
    .join(" ");
}
