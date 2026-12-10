# 026 – Tasks

- [x] T1 Move the season loaders to `@f1/shared/f1-season`, add `getRaceWinners`
- [x] T2 `apps/hub`: workspace, layout, header, sport registry, agenda (with tests)
- [x] T3 Formula 1 summary and page
- [x] T4 Football: OpenLigaDB loaders, season helpers (with tests), summary and page
- [x] T5 Overview page
- [x] T6 Screenshots desktop and phone, deploy, link the hub from both Formula 1 sites

## Outcome

- Live at https://sporthub-self.vercel.app (Vercel project `sporthub`, root `apps/hub`).
- T5 was built together with T4. Both Formula 1 headers carry a "Sporthub" link to the hub's Formula 1 page.
- The agenda shows only football in the winter: the Formula 1 season is over and Jolpica has no 2027 calendar yet.
- Not checked: a matchday in progress (the "läuft" state is covered by a unit test only) and a real phone.
