# 024 – Plan

## Surface

- Tokens: `surface` pure white, lighter hairlines, radius 8 / 12 / 20 px, one soft panel shadow.
- `base.css`: `.card` and the new global `.panel` are white rounded panels with even padding; screens take the large
  radius; the site header is sticky with a translucent blurred background and pill-shaped navigation; headings a
  step smaller.
- Modules: section rules removed, controls get 1 px hairline borders and the medium radius.

## Structure

- `@f1/ui`: `Tabs` (links, for views that are URLs), `PanelTabs` (client state, panels passed as nodes),
  `ShowMore` (a table shows its first rows until asked).
- Predictor: `view` search parameter; `ResultPanel` merges result, model and grid; the tower row shows the start
  position; `GridVsPrediction` and `BaselineComparison` go.
- Dashboard: hero reduced; `PanelTabs` around result, position chart, pace and strategy; `ShowMore` on standings.

## Cost

None.
