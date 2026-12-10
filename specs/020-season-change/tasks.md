# 020 – Tasks

- [x] T1 `chooseSeason` with tests
- [x] T2 Predictor: loaders by season, links, notice
- [x] T3 Dashboard: loaders by season, links, headings
- [x] T4 Check with a simulated date, deploy both sites

Checked on 2026-12-10: the chooser is covered by unit tests for winter, the ten-day switch, the first season and
invalid parameters. On the running apps `?season=2026` and an out-of-range season behave as specified. The winter
state itself cannot be produced before Jolpica calls 2027 current; the watchdog (spec 019) does not cover it.
