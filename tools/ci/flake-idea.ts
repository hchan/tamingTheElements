// Auto-idea for chronically flaky specs: flake-ledger.ts merge also appends one per-spec row per night to
// tools/ci/flake-nights.json, then files `ideas/brainstorm/flaky-<spec-slug>.md` for a spec under 90% on its last 3 nights.
// Pure functions are exported; only fileFlakyIdeas() touches the disk. Never files twice for a spec with an open idea.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { SpecStat } from './flake-ledger';

export interface Night {
  date: string;
  runs: number;
  passes: number;
}
export type Nights = Record<string, Night[]>;

export const NIGHTS_PATH = 'tools/ci/flake-nights.json';
export const NIGHTS_KEPT = 14;
export const STREAK = 3;
export const MIN_RATE = 0.9;

/** Adds one night per spec (rows of the same date are summed into that night); keeps the newest NIGHTS_KEPT. */
export function recordNight(nights: Nights, stats: readonly SpecStat[], date: string): Nights {
  const out: Nights = { ...nights };
  for (const s of stats) {
    if (s.runs <= 0) continue;
    const list = [...(out[s.spec] ?? [])];
    const last = list[list.length - 1];
    if (last?.date === date) list[list.length - 1] = { date, runs: last.runs + s.runs, passes: last.passes + s.passes };
    else list.push({ date, runs: s.runs, passes: s.passes });
    out[s.spec] = list.slice(-NIGHTS_KEPT);
  }
  return out;
}

/** Specs whose last STREAK nights are each under MIN_RATE, with at least one pass in the window (0 passes is a real red, see realRedSpecs). */
export function flakySpecs(nights: Nights): { spec: string; last: Night[] }[] {
  const res: { spec: string; last: Night[] }[] = [];
  for (const [spec, list] of Object.entries(nights)) {
    const last = list.slice(-STREAK);
    if (last.length !== STREAK || !last.every((n) => n.runs > 0 && n.passes / n.runs < MIN_RATE)) continue;
    if (last.some((n) => n.passes > 0)) res.push({ spec, last });
  }
  return res.sort((a, b) => (a.spec < b.spec ? -1 : 1));
}

/** Specs that failed every run on each of their last STREAK nights: a real red, not a flake; callers may log them. */
export function realRedSpecs(nights: Nights): string[] {
  const res: string[] = [];
  for (const [spec, list] of Object.entries(nights)) {
    const last = list.slice(-STREAK);
    if (last.length === STREAK && last.every((n) => n.runs > 0 && n.passes === 0)) res.push(spec);
  }
  return res.sort();
}

/** `tests/e2e/foo.spec.ts` -> `tests-e2e-foo-spec-ts`. */
export function slugOf(spec: string): string {
  return spec.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function ideaText(spec: string, last: readonly Night[], today: string): string {
  const pct = String(Math.round(MIN_RATE * 100));
  const rows = last.map((n) => `| ${n.date} | ${String(n.passes)}/${String(n.runs)} | ${((100 * n.passes) / n.runs).toFixed(0)}% |`);
  return [
    '---',
    'status: idea',
    `added: ${today}`,
    'priority: low',
    '---',
    '',
    `# Flaky spec: ${spec}`,
    '',
    `Filed automatically: \`${spec}\` passed under ${pct}% on each of its last ${String(STREAK)} nights.`,
    '',
    '| Night | Passes | Rate |',
    '| --- | --- | --- |',
    ...rows,
    '',
    `Reproduce and fix per [docs/TESTING.md](../../docs/TESTING.md) (flake loop). Acceptance: ${String(STREAK)} clean nights above ${pct}%.`,
    '',
  ].join('\n');
}

/** Writes the idea files still missing (an open one in brainstorm/ or in-progress/ blocks a second); returns the new paths. */
export function fileFlakyIdeas(nights: Nights, root: string, today: string): string[] {
  const made: string[] = [];
  for (const { spec, last } of flakySpecs(nights)) {
    const name = `flaky-${slugOf(spec)}.md`;
    if (['brainstorm', 'in-progress'].some((d) => existsSync(resolve(root, 'ideas', d, name)))) continue;
    const dir = resolve(root, 'ideas', 'brainstorm');
    mkdirSync(dir, { recursive: true });
    writeFileAtomic(resolve(dir, name), ideaText(spec, last, today));
    made.push(`ideas/brainstorm/${name}`);
  }
  return made;
}

/** Temp file in the same dir plus rename: a crash mid-write leaves the old file whole, never torn JSON. */
export function writeFileAtomic(path: string, text: string, write: (p: string, d: string) => void = writeFileSync): void {
  const tmp = `${path}.${String(process.pid)}.tmp`;
  try {
    write(tmp, text);
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

/** Reads the history; a missing file is empty, an unreadable (torn) one is reported on stderr and rethrown, never reset. */
export function readNights(path: string): Nights {
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Nights;
  } catch (e) {
    process.stderr.write(`flake-idea: ${path} is unreadable (${e instanceof Error ? e.message : String(e)}); history NOT reset, fix or restore it\n`);
    throw e;
  }
}

/** CLI hook: record tonight's roll-up in the nights file and file the ideas. */
export function recordAndFile(stats: readonly SpecStat[], now: string, root = '.'): string[] {
  const path = resolve(root, NIGHTS_PATH);
  const prev = readNights(path);
  const nights = recordNight(prev, stats, now.slice(0, 10));
  writeFileAtomic(path, `${JSON.stringify(nights, null, 2)}\n`);
  return fileFlakyIdeas(nights, root, now.slice(0, 10));
}
