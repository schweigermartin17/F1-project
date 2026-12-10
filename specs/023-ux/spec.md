# 023 – Easier to use

## Why

The look is settled; using the sites still costs more effort than it should. A walk through both of them as a
visitor found these obstacles:

1. **Changing the race is a dropdown** with 23 entries. It hides the season's shape (what is over, what is next) and
   gives no feedback while the next page loads.
2. **The prediction lists 21 drivers**, half of them at 0–1 %. The three that matter have to be found among them.
3. **The season table repeats "nicht ausgewertet" eleven times** and states hits as text, which is hard to compare
   down a column.
4. **The landing page of the predictor is long** and offers no way to jump to the prediction, which is what the
   page is named after.
5. **Past races say "Detaillierter Zeitplan noch nicht verfügbar"**, as if the schedule were still to come.
6. **Keyboard users tab through the whole navigation** on every page; there is no skip link.
7. The dashboard shows the calendar twice (dropdown on top, list at the bottom).

## What

- **US-1** As a visitor I pick a race from a strip that shows the whole season at a glance, and I see at once that my
  click was taken.
- **US-2** As a visitor I see the drivers with a real chance first and open the rest on demand.
- **US-3** As a visitor I compare model and grid per race by looking, not by reading.
- **US-4** As a visitor I jump from the top of the predictor to the prediction, the race list and the model's record.
- **US-5** As a keyboard user I skip the navigation with one key press.

## Acceptance

1. The race strip is a list of links (works without scripts), marks the selected and the next race, distinguishes
   past from upcoming rounds, scrolls the selected one into view and shows a pending state on the clicked race.
2. The tower shows eight drivers by default and all on demand; the count of hidden drivers is stated.
3. Hits appear as three marks plus the text; a round without evaluation shows a dash (the words remain for screen
   readers).
4. A skip link is the first focusable element on every page.
5. No information that was visible before becomes unreachable.
