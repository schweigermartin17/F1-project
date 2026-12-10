# 027 – American football and ski jumping

## Why

Martin's answers of 2026-12-10 to the open questions of spec 026: American football may use ESPN's undocumented
interface, winter sports start with ski jumping, the hub moves to `sport.schweiger.business`.

## What

- **Football** (`/football`): the NFL. Standings by conference and division with the playoff seeds as they stand,
  the current week's games with scores and kick-off times in German time, any other week of the regular season
  by URL.
- **Ski jumping** (`/skispringen`): the World Cup, men and women. The season's calendar with the podium of every
  competition held, the overall standings and the Nations Cup.
- Both sports appear on the overview with a tile and in the common agenda. Ski jumping has dates without start
  times; the agenda shows such events as open in time and keeps them for the whole day.
- The hub's address is `sport.schweiger.business`; the Formula 1 sites link there, and the daily watchdog checks
  the hub as it checks the other two sites.

## Acceptance

1. `/football` shows 32 teams in 8 divisions with record and point difference; `?woche=N` shows that week.
2. `/skispringen` shows the calendar with podiums, the top of the overall standings and the Nations Cup;
   `?klasse=frauen` shows the women's World Cup.
3. A source that fails or changes shape leaves a note in its section; nothing else on the page breaks.
4. No team or league logos; every source is named in the footer.
5. The overview agenda mixes all four sports in date order.

## Limits, stated plainly

- ESPN's interface is undocumented and not officially released for others; it can change or disappear without
  notice. The page then shows its notes until someone adapts the loader.
- The FIS offers no free data interface. The ski jumping data is read from the English Wikipedia article on the
  season (CC BY-SA), which volunteers update, usually within hours of a competition. It lists the top ten of
  each standing, not the full field, and no start times.
- In the NFL playoffs the page shows the games ESPN lists for the current round, without the week navigation.
