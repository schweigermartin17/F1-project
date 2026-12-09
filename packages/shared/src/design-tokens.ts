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
   * "Pit wall" palette (spec 017). The page is light paper with dark ink; data that needs team
   * colours sits on dark "screens", where those colours keep their contrast.
   */
  color: {
    bg: "#eceef0", // page: pit-lane concrete
    surface: "#ffffff", // raised rows, inputs
    "surface-2": "#e1e4e7", // quiet fill: bar tracks, hover
    border: "#c5cad0", // hairlines
    "border-strong": "#111418", // section rules
    fg: "#111418", // ink
    muted: "#55606b", // secondary text (6.3:1 on bg)
    accent: "#d5231a", // kerb red: the current item, links
    "accent-soft": "#b81d15", // pressed / hover
    pos: "#0a7038", // hit, improvement (timing green, darkened for paper)
    neg: "#b3261e", // miss
    warn: "#7a5e00", // caution (timing yellow, darkened for paper)
    best: "#7a2bc4", // best / model (timing purple)
    gold: "#b8860b", // P1
    silver: "#6b7480", // P2
    bronze: "#a0572a", // P3
    screen: "#15181c", // timing screen
    "screen-2": "#1f2429", // rows on a screen
    "screen-line": "#2e353c", // hairlines on a screen
    "screen-fg": "#f2f4f5", // text on a screen
    "screen-muted": "#9aa4ae", // secondary text on a screen
    "screen-pos": "#3ddc84", // timing green
    "screen-neg": "#ff6b5e",
    "screen-warn": "#ffd23f", // timing yellow
    "screen-best": "#c77dff", // timing purple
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
    sm: "2px",
    md: "4px",
    lg: "4px",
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
    card: "none",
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
