// Loads tools/ci/known-red.json and matches failing e2e tests against recorded known reds.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** One recorded red e2e test ("ticket"). Matching: same spec basename, test title contains `titleIncludes`. */
export interface KnownRedEntry {
  readonly file: string;
  /** `e2e` (default when absent, so old files parse unchanged) or `unit` (a vitest unit/repo test, `file` is the repo-relative test path). */
  readonly kind?: 'e2e' | 'unit';
  readonly titleIncludes: string;
  readonly tier?: string;
  readonly firstSeen?: string;
  readonly idea?: string;
  readonly status?: string;
  /** Optional sha of the red run; a later pass closes the entry (else the `redAt`/`firstSeen` day is compared). */
  readonly redSha?: string;
  readonly redAt?: string;
  readonly closedBy?: string;
  readonly closedAt?: string;
}

/** Tolerant parse: accepts `{entries: [...]}` or a bare array, drops malformed rows and entries whose status is `fixed`. */
export function parseKnownRed(v: unknown): KnownRedEntry[] {
  const list: unknown = Array.isArray(v) ? v : (v as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) return [];
  const out: KnownRedEntry[] = [];
  for (const e of list as unknown[]) {
    const r = e as Partial<KnownRedEntry> | null;
    if (!r || typeof r.file !== 'string' || typeof r.titleIncludes !== 'string' || r.titleIncludes === '') continue;
    if (r.status === 'fixed') continue;
    if (r.kind !== undefined && r.kind !== 'e2e' && r.kind !== 'unit') continue;
    out.push(r as KnownRedEntry);
  }
  return out;
}

/**
 * Load tools/ci/known-red.json under `root`. A missing file means no entries; a present file that cannot be read or parsed
 * (torn write, corrupt JSON) is loud: one stderr line naming the file, then a throw, so callers fail instead of treating
 * every red as unrecorded.
 */
export function loadKnownRed(root: string): KnownRedEntry[] {
  const file = join(root, 'tools/ci/known-red.json');
  if (!existsSync(file)) return [];
  try {
    return parseKnownRed(JSON.parse(readFileSync(file, 'utf8')) as unknown);
  } catch (err) {
    const msg = `known-red: cannot parse ${file}: ${err instanceof Error ? err.message : String(err)}`;
    process.stderr.write(`${msg}\n`);
    throw new Error(msg, { cause: err });
  }
}

/**
 * Non-throwing sibling of `loadKnownRed` for status-writing callers: a corrupt file yields `list: []` plus `warning` (the same text
 * the loader writes to stderr), so the caller can put it into its status output instead of treating the empty list as "no reds".
 */
export function loadKnownRedResult(root: string): { list: KnownRedEntry[]; warning?: string } {
  try {
    return { list: loadKnownRed(root) };
  } catch (err) {
    return { list: [], warning: err instanceof Error ? err.message : String(err) };
  }
}

/** The open (non-fixed) record whose `idea` link (`ideas/<folder>/<slug>.md`) names `slug`, or undefined. An idea:move to done of such a slug fails tests/repo/known-red-ideas-exist.test.ts. */
export function openKnownRedLinking(entries: readonly KnownRedEntry[], slug: string): KnownRedEntry | undefined {
  return entries.find((e) => e.status !== 'fixed' && /^ideas\/(?:brainstorm|in-progress|done)\/([^/]+)\.md$/.exec(e.idea ?? '')?.[1] === slug);
}

/** Is a failing unit/repo test recorded? Unit entries match the repo-relative path exactly (slashes normalised) and the title by substring; e2e entries never match. */
export function isKnownUnitRed(entries: readonly KnownRedEntry[], file: string, title: string): boolean {
  const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');
  return entries.some((e) => e.kind === 'unit' && norm(e.file) === norm(file) && title.includes(e.titleIncludes));
}

/** A full green nightly (no `spec`) or a recorded passing rerun of one spec (`spec` set). */
export interface PassRecord {
  readonly sha: string;
  readonly finishedAt: string;
  readonly spec?: string;
}

/**
 * Pure: close (status `fixed`, plus `closedBy`/`closedAt`) every open entry that a pass record is newer than.
 * Newer = `isAfter(pass.sha, entry.redSha)` when the entry records a red sha, else the pass day is after `redAt`/`firstSeen`
 * (conservative: the same day does not close). An entry with neither reference never closes. A rerun record closes only its own spec.
 */
export function closeKnownRed(
  entries: readonly KnownRedEntry[],
  passes: readonly PassRecord[],
  isAfter: (passSha: string, redSha: string) => boolean,
): { entries: KnownRedEntry[]; closed: KnownRedEntry[] } {
  const closed: KnownRedEntry[] = [];
  const out = entries.map((e) => {
    if (e.status === 'fixed' || e.kind === 'unit') return e; // a green e2e run says nothing about a unit test
    const day = e.redAt ?? e.firstSeen;
    const p = passes.find((q) => (q.spec === undefined || q.spec === e.file) && (e.redSha ? isAfter(q.sha, e.redSha) : day !== undefined && q.finishedAt.slice(0, 10) > day));
    if (!p) return e;
    const c: KnownRedEntry = { ...e, status: 'fixed', closedBy: p.sha, closedAt: p.finishedAt };
    closed.push(c);
    return c;
  });
  return { entries: out, closed };
}

/** Close entries in `<root>/tools/ci/known-red.json` against `passes`; rewrites the file only when something closed (other keys and fixed rows kept). Returns the closed entries. */
export function applyClose(root: string, passes: readonly PassRecord[], isAfter: (a: string, b: string) => boolean, write = true): KnownRedEntry[] {
  const path = join(root, 'tools/ci/known-red.json');
  const file = JSON.parse(readFileSync(path, 'utf8')) as { entries?: KnownRedEntry[] };
  const r = closeKnownRed(file.entries ?? [], passes, isAfter);
  if (write && r.closed.length > 0) writeFileSync(path, JSON.stringify({ ...file, entries: r.entries }, null, 2) + '\n');
  return r.closed;
}

/**
 * Nightly collect on a green run: never touches the tracked file (a dirty main checkout can block the 02:00 push or a merge).
 * Records the closable entries in `<statusDir>/known-red-closable.json` (untracked) and returns them; a worktree then runs `known-red.ts close`.
 */
export function proposeClose(root: string, statusDir: string, pass: PassRecord, isAfter: (a: string, b: string) => boolean, tierFiles?: readonly string[]): KnownRedEntry[] {
  // A tiered green (nightly important/rest) only proves the specs it ran: close only entries whose spec file was in the tier's list.
  const base = (f: string): string => f.replace(/^.*\//, '');
  const ran = tierFiles === undefined ? undefined : new Set(tierFiles.map(base));
  const closed = applyClose(root, [pass], isAfter, false).filter((e) => ran === undefined || ran.has(base(e.file)));
  if (closed.length > 0) writeFileSync(join(statusDir, 'known-red-closable.json'), JSON.stringify({ pass, closable: closed.map((e) => ({ file: e.file, titleIncludes: e.titleIncludes })) }, null, 2) + '\n');
  return closed;
}

/** Full green runs from nightly-history.jsonl lines: state `pass` with a 40-hex sha and a finish time; corrupt lines skipped. */
export function greenRunsFromHistory(lines: readonly string[]): PassRecord[] {
  return greenRunsWithCorrupt(lines).passes;
}

/** As `greenRunsFromHistory`, plus the count of lines that are not valid JSON (blank lines included). */
export function greenRunsWithCorrupt(lines: readonly string[]): { passes: PassRecord[]; corrupt: number } {
  const out: PassRecord[] = [];
  let corrupt = 0;
  for (const l of lines) {
    try {
      const s = JSON.parse(l) as { state?: unknown; sha?: unknown; finishedAt?: unknown };
      if (s.state === 'pass' && typeof s.sha === 'string' && /^[0-9a-f]{40}$/.test(s.sha) && typeof s.finishedAt === 'string' && s.finishedAt !== '') out.push({ sha: s.sha, finishedAt: s.finishedAt });
    } catch { corrupt += 1; }
  }
  return { passes: out, corrupt };
}

/** `git merge-base --is-ancestor red pass` and not equal: the pass sha is strictly newer than the red sha. */
export function gitIsAfter(root: string): (passSha: string, redSha: string) => boolean {
  return (a, b) => a !== b && spawnSync('git', ['merge-base', '--is-ancestor', b, a], { cwd: root }).status === 0;
}

/** `close [--rerun <spec> <sha> <iso-time>]`: close entries that the newest green nightly in the shared tte-gate history (or a recorded rerun) passed after their red. */
export function main(argv: readonly string[], root = process.cwd()): void {
  const rest = argv.slice(1);
  const rerunOk = rest.length === 4 && rest[0] === '--rerun' && rest.slice(1).every((a) => a !== '') && !Number.isNaN(Date.parse(rest[3] ?? ''));
  if (argv[0] !== 'close' || (rest.length > 0 && !rerunOk)) {
    console.error('usage: known-red.ts close [--rerun <spec> <sha> <iso-time>]');
    process.exitCode = 2;
    return;
  }
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' });
  const common = (r.stdout ?? '').trim();
  if (r.status !== 0 || common === '') {
    console.error(`known-red: cannot find the git common dir for ${root}`);
    process.exitCode = 1;
    return;
  }
  const histPath = join(common, 'tte-gate', 'nightly-history.jsonl');
  let lines: string[] = [];
  if (existsSync(histPath)) {
    try { lines = readFileSync(histPath, 'utf8').split('\n').filter(Boolean); } catch {
      console.error('known-red: history unreadable');
      process.exitCode = 1;
      return;
    }
  }
  const hist = greenRunsWithCorrupt(lines);
  if (hist.corrupt > 0) console.error(`known-red: ${String(hist.corrupt)} corrupt history line(s)`);
  if (hist.corrupt > 0 && hist.passes.length === 0) {
    process.exitCode = 1;
    return;
  }
  const passes = hist.passes.reverse();
  if (rerunOk) passes.unshift({ spec: (rest[1] ?? '').replace(/\\/g, '/').replace(/^\.\//, ''), sha: rest[2] ?? '', finishedAt: rest[3] ?? '' });
  const closed = applyClose(root, passes, gitIsAfter(root));
  for (const e of closed) console.log(`closed\t${e.file}\t${e.titleIncludes}\tby ${e.closedBy ?? ''}`);
  console.log(`known-red: closed ${String(closed.length)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
