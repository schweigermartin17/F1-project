/** "in 2 Tagen 3 Std", "in 9 Std 12 Min", "in 4 Min"; null once the event has started. */
export function remaining(ms: number): string | null {
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0)
    return `in ${days} ${days === 1 ? "Tag" : "Tagen"}${hours > 0 ? ` ${hours} Std` : ""}`;
  if (hours > 0) return `in ${hours} Std${mins > 0 ? ` ${mins} Min` : ""}`;
  return `in ${mins} Min`;
}
