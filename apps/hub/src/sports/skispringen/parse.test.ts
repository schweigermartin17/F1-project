import { describe, expect, it } from "vitest";

import {
  articleTitle,
  nationName,
  parseCalendar,
  parseStanding,
  section,
  skiSeason,
  winTally,
} from "./parse";

// Excerpts of the article as it stood on 2026-12-10.
const CALENDAR = `
{|class="wikitable plainrowheaders"
|+ Event key: L – large hill / F – flying hill
! scope="col" |Date
|-
| align="center" |1178
| align="center" |1
| align="right" |21 November 2026
| rowspan="2" |{{flagicon|NOR}} [[Lillehammer]]<br><small>([[Lysgardsbakken]] HS140)</small>
| align="right" |{{Abbr|L <sub>858</sub>|Men's large hill event No. 858 (in a row)}}
| {{flagicon|AUT}} [[Stephan Embacher]] 
| {{flagicon|NOR}} [[Halvor Egner Granerud]] 
| {{flagicon|AUT}} [[Raffael Zimmermann]] 
| bgcolor=#FFFFCC | {{flagicon|AUT}} [[Stephan Embacher]]
| <ref>{{cite web|title=1st Men's Individual HS140: Lillehammer (NOR)|date=21 November 2026}}</ref>
|-
| align="center" |1179
| align="center" |2
| align="right" |22 November 2026
| align="right" |L <sub>859</sub>
| {{flagicon|NOR}} [[Kristoffer Eriksen Sundal]]
| {{flagicon|AUT}} [[Raffael Zimmermann]] 
| {{flagicon|NOR}} [[Isak Andreas Langmo]]
| bgcolor=#FFFFCC | {{flagicon|AUT}} [[Stephan Embacher]]<br>{{flagicon|NOR}} [[Kristoffer Eriksen Sundal]]
| <ref>{{cite web|title=2nd Men's Individual HS140: Lillehammer (NOR)|publisher=[[International Ski Federation|FIS]]}}</ref>
|-
| align="center" |1180
| align="center" |3
| align="right" |28 November 2026
| rowspan="2" |{{flagicon|FIN}} [[Kuusamo|Ruka]]<br><small>([[Rukatunturi ski jumping hill|Rukatunturi]] HS142)</small>
| align="right" |L <sub>860</sub>
| {{flagicon|AUT}} [[Stephan Embacher]]
| {{flagicon|SUI}} [[Sandro Hauswirth (ski jumper)|Sandro Hauswirth]]
| {{flagicon|NOR}} [[Marius Lindvik]]
| rowspan="4" bgcolor=#FFFFCC | {{flagicon|AUT}} [[Stephan Embacher]]
| <ref>x</ref>
|- bgcolor=#F5EADF
| align="center" |1189
| align="center" |12
| align="right" |1 January 2027
| {{flagicon|GER}} [[Garmisch-Partenkirchen|Garmisch-Pa]]<br><small>([[Große Olympiaschanze|Olympiaschanze]] HS142)</small>
| align="right" |L <sub>869</sub>
| 
| 
| 
| bgcolor=#FFFFCC | 
| bgcolor=white|
|- bgcolor="#fcdbee"
| colspan="2" align="center" style=color:#696969|''qualifying''
| align="right" |18 March 2027
| rowspan="4"| {{flagicon|SLO}} [[Planica]]<br><small>([[Letalnica bratov Gorišek|Letalnica b. Gorišek]] HS240)</small>
| align="right" style=color:#696969|F <sub>Qro</sub>
| 
|- bgcolor="#fcdbee"
| align="center" |1203
| align="center" |26
| align="right" |19 March 2027
| align="right" |F <sub>160</sub>
| 
| bgcolor=#FFFFCC | 
|}`;

describe("parseCalendar", () => {
  const rows = parseCalendar(CALENDAR);

  it("reads the individual competitions and skips qualifying rows", () => {
    expect(rows.map((r) => r.no)).toEqual([1, 2, 3, 12, 26]);
  });

  it("reads date, place, hill and podium", () => {
    expect(rows[0]).toEqual({
      no: 1,
      date: "2026-11-21",
      place: "Lillehammer",
      country: "NOR",
      hillSize: 140,
      kind: "L",
      podium: [
        { name: "Stephan Embacher", country: "AUT" },
        { name: "Halvor Egner Granerud", country: "NOR" },
        { name: "Raffael Zimmermann", country: "AUT" },
      ],
    });
  });

  it("carries a place across the rows it spans and leaves the leader column out", () => {
    expect(rows[1]).toMatchObject({ place: "Lillehammer", date: "2026-11-22" });
    expect(rows[1]!.podium.map((a) => a.name)).toEqual([
      "Kristoffer Eriksen Sundal",
      "Raffael Zimmermann",
      "Isak Andreas Langmo",
    ]);
  });

  it("prefers the known name of a place and drops disambiguation from names", () => {
    expect(rows[2]!.place).toBe("Ruka");
    expect(rows[2]!.podium[1]!.name).toBe("Sandro Hauswirth");
    expect(rows[3]!.place).toBe("Garmisch-Partenkirchen");
  });

  it("has no podium before a competition and takes the place from a qualifying row", () => {
    expect(rows[3]!.podium).toEqual([]);
    expect(rows[4]).toMatchObject({ place: "Planica", hillSize: 240, kind: "F", podium: [] });
  });

  it("returns nothing for text without a table", () => {
    expect(parseCalendar("nothing here")).toEqual([]);
  });
});

describe("parseStanding", () => {
  it("reads athletes with their nation", () => {
    const standing = parseStanding(`
!|''after 6 of 27 events''
|- 
| align=center| 1 || {{flagicon|AUT}} [[Stephan Embacher]] || align=center|490
|-
| align=center| 2 || {{flagicon|AUT}} [[Jan Hörl]] || align=center|270`);
    expect(standing.after).toEqual({ held: 6, planned: 27 });
    expect(standing.rows).toEqual([
      { rank: 1, name: "Stephan Embacher", country: "AUT", points: 490 },
      { rank: 2, name: "Jan Hörl", country: "AUT", points: 270 },
    ]);
  });

  it("reads nations", () => {
    const standing = parseStanding(`| align=center| 1 || {{AUT}} || align=center|1770`);
    expect(standing.rows).toEqual([{ rank: 1, name: "AUT", country: "AUT", points: 1770 }]);
    expect(standing.after).toBeNull();
  });
});

describe("section", () => {
  const text = `== Men's Individual ==
=== Calendar ===
men calendar
=== Overall ===
men overall
== Women's Individual ==
=== Calendar ===
women calendar
== Team events ==
=== Calendar ===
team`;

  it("cuts a subsection out of its chapter", () => {
    expect(section(text, "Men's Individual", "Overall")?.trim()).toBe("men overall");
    expect(section(text, "Women's Individual", "Calendar")?.trim()).toBe("women calendar");
  });

  it("does not look into the next chapter", () => {
    expect(section(text, "Women's Individual", "Overall")).toBeNull();
    expect(section(text, "Mixed", "Calendar")).toBeNull();
  });
});

describe("season and names", () => {
  it("names a winter by its first year", () => {
    expect(skiSeason(new Date("2026-12-10T00:00:00Z"))).toBe(2026);
    expect(skiSeason(new Date("2027-03-20T00:00:00Z"))).toBe(2026);
    expect(skiSeason(new Date("2027-10-01T00:00:00Z"))).toBe(2027);
    expect(articleTitle(2026)).toBe("2026–27 FIS Ski Jumping World Cup");
  });

  it("translates known nations and keeps unknown codes", () => {
    expect(nationName("GER")).toBe("Deutschland");
    expect(nationName("XYZ")).toBe("XYZ");
  });
});

describe("winTally", () => {
  it("counts wins over the competitions held", () => {
    const tally = winTally(parseCalendar(CALENDAR));
    expect(tally.map((t) => [t.athlete.name, t.wins])).toEqual([
      ["Stephan Embacher", 2],
      ["Kristoffer Eriksen Sundal", 1],
    ]);
  });
});
