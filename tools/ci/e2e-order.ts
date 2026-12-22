/**
 * Longest-first spec order for the full e2e lane (ideas/in-progress/e2e-30min-longest-first-1221.md).
 * Playwright ignores CLI file order: files come from a directory walk sorted by name, and spec arguments only filter.
 * Projects, however, are dispatched in config order, so `playwright.ordered.config.ts` gives each of the costliest
 * specs its own project (descending cost) and leaves every other spec in the base `chromium` project.
 * Pure: no fs; the config file feeds it the directory listing and tools/ci/e2e-durations.json.
 */
export interface DurationsLike {
  specs: Record<string, { sec: number }>;
}

/** How many of the costliest specs get their own project (the rest stay name-ordered in the base project). */
export const HEAD_COUNT = 12;

const base = (f: string): string => f.replace(/^.*\//, '');

/** Spec basenames sorted by recorded cost, descending (ties by name); specs missing from the durations go last, by name. */
export function orderLongestFirst(durations: DurationsLike, files: readonly string[]): string[] {
  const names = [...new Set(files.map(base))].sort();
  const known = names.filter((f) => durations.specs[f] !== undefined);
  const unknown = names.filter((f) => durations.specs[f] === undefined);
  known.sort((a, b) => (durations.specs[b] as { sec: number }).sec - (durations.specs[a] as { sec: number }).sec || (a < b ? -1 : 1));
  return [...known, ...unknown];
}

export interface OrderedBuckets {
  /** Own-project specs, costliest first. */
  head: string[];
  /** Everything else (kept in the base project, Playwright's name order). */
  rest: string[];
}

export function splitHead(durations: DurationsLike, files: readonly string[], headCount = HEAD_COUNT): OrderedBuckets {
  const ordered = orderLongestFirst(durations, files);
  const head = ordered.filter((f) => durations.specs[f] !== undefined).slice(0, headCount);
  const inHead = new Set(head);
  return { head, rest: ordered.filter((f) => !inHead.has(f)).sort() };
}
