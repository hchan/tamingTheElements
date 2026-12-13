/**
 * E2E red rerun queue (E4). Pure decision logic plus a thin CLI.
 * Reds arrive as typed {spec, sha}; state is keyed `spec@sha` in `<git common dir>/tte-gate/e2e-red-queue.json`.
 * All pending reds go into ONE batched rerun (<= 150 tests, `--repeat-each 3`) via the e2e router (`pnpm e2e -- <specs>`).
 * Rules: at most 1 submit per hour, none 22:30-07:00 local (the nightly owns the PC), max 3 reds per key (the 4th is
 * `needs-human`), a router hold exit (89/94/95/96) is recorded, never retried and not a round.
 * CLI: `tsx tools/ci/e2e-red-queue.ts add <spec>@<sha>... | run | status`.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin, shiftLocal } from './pc-gate-logic';
import { repoRoot } from '../repo-root';

const MAX_TESTS = 150;
const REPEAT_EACH = 3;
export const MAX_REDS = 3;
export const MIN_GAP_MS = 3_600_000;
export const HOLD_EXITS: readonly number[] = [89, 94, 95, 96];

export interface Red {
  readonly spec: string;
  readonly sha: string;
  /** Tests in the spec (default 1); counts toward the 150 cap. */
  readonly tests?: number;
}
export type RedState = 'pending' | 'inflight' | 'idle' | 'needs-human';
export interface Entry {
  readonly spec: string;
  readonly sha: string;
  readonly tests: number;
  /** Reds reported (deduped while pending or inflight). */
  readonly reds: number;
  /** Rerun jobs that ran to a real exit. */
  readonly rounds: number;
  readonly state: RedState;
}
export interface Hold {
  readonly at: string;
  readonly exit: number;
  readonly keys: readonly string[];
}
export interface QueueState {
  readonly entries: Readonly<Record<string, Entry>>;
  /** Last submit that reached a real exit (ISO). */
  readonly lastSubmitAt: string | null;
  /** Last hold; also blocks a resubmit for an hour (no retry). */
  readonly lastHold: Hold | null;
}
export const EMPTY: QueueState = { entries: {}, lastSubmitAt: null, lastHold: null };
export const keyOf = (r: { spec: string; sha: string }): string => `${r.spec}@${r.sha}`;

/** Record reds. A key already pending or inflight is not queued twice; a 4th red is needs-human. */
export function addReds(s: QueueState, reds: readonly Red[]): QueueState {
  const entries: Record<string, Entry> = { ...s.entries };
  for (const r of reds) {
    const k = keyOf(r);
    const e = entries[k];
    if (!e) {
      entries[k] = { spec: r.spec, sha: r.sha, tests: r.tests ?? 1, reds: 1, rounds: 0, state: 'pending' };
    } else if (e.state === 'idle') {
      const n = e.reds + 1;
      entries[k] = { ...e, reds: n, state: n > MAX_REDS ? 'needs-human' : 'pending' };
    }
  }
  return { ...s, entries };
}

/** Local-clock quiet window 22:30-07:00. */
export function inQuietHours(now: Date, localOffsetMin = 0): boolean {
  const l = shiftLocal(now, localOffsetMin);
  const m = l.getHours() * 60 + l.getMinutes();
  return m >= 22 * 60 + 30 || m < 7 * 60;
}

export type Decision =
  | { readonly submit: true; readonly keys: readonly string[]; readonly specs: readonly string[] }
  | { readonly submit: false; readonly reason: 'empty' | 'quiet-hours' | 'rate-limit' | 'inflight' | 'hold' };

/** One batch of pending keys, up to MAX_TESTS tests (the first key always fits). */
export function decide(s: QueueState, now: Date, localOffsetMin = 0): Decision {
  const all = Object.entries(s.entries);
  if (all.some(([, e]) => e.state === 'inflight')) return { submit: false, reason: 'inflight' };
  const pending = all.filter(([, e]) => e.state === 'pending');
  if (pending.length === 0) return { submit: false, reason: 'empty' };
  if (inQuietHours(now, localOffsetMin)) return { submit: false, reason: 'quiet-hours' };
  const recent = (iso: string | null | undefined): boolean => iso != null && now.getTime() - Date.parse(iso) < MIN_GAP_MS;
  if (recent(s.lastSubmitAt)) return { submit: false, reason: 'rate-limit' };
  if (recent(s.lastHold?.at)) return { submit: false, reason: 'hold' };
  const keys: string[] = [];
  let n = 0;
  for (const [k, e] of pending) {
    if (keys.length > 0 && n + e.tests > MAX_TESTS) break;
    keys.push(k);
    n += e.tests;
  }
  const specs = [...new Set(keys.map((k) => (s.entries[k] as Entry).spec))];
  return { submit: true, keys, specs };
}

function patch(s: QueueState, keys: readonly string[], f: (e: Entry) => Entry): QueueState {
  const entries: Record<string, Entry> = { ...s.entries };
  for (const k of keys) {
    const e = entries[k];
    if (e) entries[k] = f(e);
  }
  return { ...s, entries };
}

/** Submitter: runs the router for the specs with `--repeat-each 3`; resolves to the router exit code. */
export type Submitter = (specs: readonly string[], repeatEach: number) => Promise<number>;
export interface RunDeps {
  readonly now: () => Date;
  /** OS-minus-Node local shift in minutes (default 0). */
  readonly localOffsetMin?: number;
  readonly submit: Submitter;
  /** Persist state before the job starts (marks keys inflight so a second process does not queue them again). */
  readonly save: (s: QueueState) => void;
}
export interface RunResult {
  readonly state: QueueState;
  readonly decision: Decision;
  readonly exit?: number;
}

/** Decide, mark inflight, submit once, then record the outcome. A hold exit is not a round. */
export async function runOnce(s: QueueState, d: RunDeps): Promise<RunResult> {
  const decision = decide(s, d.now(), d.localOffsetMin ?? 0);
  if (!decision.submit) return { state: s, decision };
  const flying = patch(s, decision.keys, (e) => ({ ...e, state: 'inflight' }));
  d.save(flying);
  const exit = await d.submit(decision.specs, REPEAT_EACH);
  const at = d.now().toISOString();
  const done: QueueState = HOLD_EXITS.includes(exit)
    ? { ...patch(flying, decision.keys, (e) => ({ ...e, state: 'pending' })), lastHold: { at, exit, keys: decision.keys } }
    : { ...patch(flying, decision.keys, (e) => ({ ...e, rounds: e.rounds + 1, state: 'idle' })), lastSubmitAt: at };
  d.save(done);
  return { state: done, decision, exit };
}

// ---- thin CLI ----
export const stateFile = (dir: string): string => join(dir, 'e2e-red-queue.json');

/** Missing file: quiet EMPTY. Existing but unreadable or unparsable: warn on stderr, keep a `.corrupt-<n>` copy, then EMPTY. */
export function loadState(dir: string): QueueState {
  const file = stateFile(dir);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return EMPTY;
    process.stderr.write(`e2e-red-queue: cannot read ${file}: ${String(e)}; starting empty\n`);
    return EMPTY;
  }
  try {
    const j = JSON.parse(text) as Partial<QueueState> | null;
    return { entries: j?.entries ?? {}, lastSubmitAt: j?.lastSubmitAt ?? null, lastHold: j?.lastHold ?? null };
  } catch (e) {
    let n = 1;
    while (existsSync(`${file}.corrupt-${String(n)}`)) n += 1;
    const backup = `${file}.corrupt-${String(n)}`;
    copyFileSync(file, backup);
    process.stderr.write(`e2e-red-queue: state file ${file} does not parse (${String(e)}); backed up to ${backup}, starting empty\n`);
    return EMPTY;
  }
}

export function saveState(dir: string, s: QueueState): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${stateFile(dir)}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`);
  renameSync(tmp, stateFile(dir));
}

/** Real submitter: the existing router, never ssh, never the Mac by force. */
export const routerSubmit: Submitter = (specs, repeatEach) => {
  const r = spawnSync('corepack', ['pnpm', 'e2e', '--', ...specs, '--repeat-each', String(repeatEach)], { stdio: 'inherit' });
  return Promise.resolve(r.status ?? 2);
};

/** Absolute git common dir of `repo`, or undefined when git fails or prints nothing. */
export function gitCommonDir(repo: string): string | undefined {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repo, encoding: 'utf8' });
  const out = (r.stdout ?? '').trim();
  return r.status === 0 && out !== '' ? out : undefined;
}

export async function main(argv: readonly string[], repo: string = repoRoot): Promise<number> {
  const common = gitCommonDir(repo);
  if (common === undefined) {
    process.stderr.write(`e2e-red-queue: cannot find the git common dir for ${repo}\n`);
    return 1;
  }
  const dir = join(common, 'tte-gate');
  const [cmd, ...rest] = argv;
  const s = loadState(dir);
  if (cmd === 'add') {
    const reds = rest.map((a) => ({ spec: a.slice(0, a.lastIndexOf('@')), sha: a.slice(a.lastIndexOf('@') + 1) })).filter((r) => r.spec !== '' && r.sha !== '');
    saveState(dir, addReds(s, reds));
    return 0;
  }
  if (cmd === 'run') {
    const r = await runOnce(s, { now: () => new Date(), localOffsetMin: osOffsetMin(osLocalMinutes(), new Date()), submit: routerSubmit, save: (x) => { saveState(dir, x); } });
    process.stdout.write(`${JSON.stringify(r.decision)}${r.exit === undefined ? '' : ` exit=${String(r.exit)}`}\n`);
    return r.exit !== undefined && HOLD_EXITS.includes(r.exit) ? r.exit : 0;
  }
  if (cmd === 'status') {
    process.stdout.write(`${JSON.stringify(s, null, 2)}\n`);
    return 0;
  }
  process.stderr.write('usage: e2e-red-queue.ts add <spec>@<sha>... | run | status\n');
  return 2;
}

if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  void main(process.argv.slice(2)).then((c) => process.exit(c));
}
