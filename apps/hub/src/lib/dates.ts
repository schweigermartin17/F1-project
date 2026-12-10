/** Dates as the hub prints them: German, in Central European time, the same on server and client. */

const ZONE = "Europe/Berlin";

const DAY = new Intl.DateTimeFormat("de-DE", {
  timeZone: ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});
const TIME = new Intl.DateTimeFormat("de-DE", {
  timeZone: ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const LONG = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "Fr., 18. Dez." */
export function dayLabel(iso: string): string {
  return DAY.format(new Date(iso));
}

/** "20:30" */
export function timeLabel(iso: string): string {
  return TIME.format(new Date(iso));
}

/** A calendar date without a time, "6. Dezember 2026". */
export function longDate(isoDate: string): string {
  return LONG.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

/** The local calendar day of an instant, as a key for grouping: "2026-12-18". */
export function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE }).format(new Date(iso));
}
