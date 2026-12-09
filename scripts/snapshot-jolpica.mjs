#!/usr/bin/env node
/* global console, fetch, process, setTimeout, URL */
// Writes packages/shared/src/data/jolpica-snapshot.json: the raw Jolpica answers both apps fall back to
// when the live API is unreachable or rate-limited (spec 011). Run after a race weekend: `pnpm snapshot`.
import { writeFileSync } from "node:fs";

const BASE = "https://api.jolpi.ca/ergast/f1";
const SEASON = Number(process.argv[2] ?? new Date().getUTCFullYear());
const OUT = new URL("../packages/shared/src/data/jolpica-snapshot.json", import.meta.url);
// Jolpica sits behind a bot filter that challenges the default Node user agent. Say who we are.
const HEADERS = {
  Accept: "application/json",
  "User-Agent": "f1-portfolio/1.0 (+https://github.com/schweigermartin17/F1-project)",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Wikipedia links are the bulk of every answer and no screen uses them.
const strip = (value) =>
  Array.isArray(value)
    ? value.map(strip)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([k]) => k !== "url")
            .map(([k, v]) => [k, strip(v)]),
        )
      : value;

async function get(path, query = "") {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`${BASE}/${path}/?format=json${query}`, { headers: HEADERS });
    if (res.ok) {
      await sleep(1500); // Jolpica throttles bursts hard
      return strip(await res.json());
    }
    console.error(`${path}: HTTP ${res.status}, attempt ${attempt}`);
    await sleep(attempt * 5000);
  }
  throw new Error(`Jolpica gave no answer for ${path}`);
}

const entries = {};
const schedule = await get(`${SEASON}`);
entries[`${SEASON}`] = schedule;
entries[`${SEASON}/driverstandings`] = await get(`${SEASON}/driverstandings`);
entries[`${SEASON}/constructorstandings`] = await get(`${SEASON}/constructorstandings`);

let lastRound = 0;
const circuits = new Set();
for (const race of schedule.MRData.RaceTable.Races) {
  circuits.add(race.Circuit.circuitId);
  const results = await get(`${SEASON}/${race.round}/results`);
  if (results.MRData.RaceTable.Races.length === 0) continue; // not driven yet
  lastRound = Number(race.round);
  entries[`${SEASON}/${race.round}/results`] = results;
  entries[`${SEASON}/${race.round}/qualifying`] = await get(`${SEASON}/${race.round}/qualifying`);
}
for (const circuit of circuits) {
  entries[`circuits/${circuit}/results/1`] = await get(
    `circuits/${circuit}/results/1`,
    "&limit=60",
  );
}

writeFileSync(
  OUT,
  JSON.stringify({ season: SEASON, lastRound, takenAt: new Date().toISOString(), entries }),
);
console.log(`${Object.keys(entries).length} answers, season ${SEASON}, last round ${lastRound}`);
