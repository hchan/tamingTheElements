// UTC-day rotation for slow e2e specs (e2e-status-ring-rotate-1223). DOM-free and Playwright-free so tests/repo can import it.

export const DAY_MS = 86_400_000;

/** The UTC day number of `nowMs` (days since 1970-01-01). */
export const utcDay = (nowMs: number): number => Math.floor(nowMs / DAY_MS);

/** True when case number `index` (0-based position in the spec's case list) runs on `day` with `parts` slots, or always when `full`. Over any `parts` consecutive days every index runs exactly once. */
export function runsOnDay(index: number, day: number, parts: number, full: boolean): boolean {
  return full || index % parts === ((day % parts) + parts) % parts;
}
