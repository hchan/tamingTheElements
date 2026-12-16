/**
 * `.scratch/builder-result.txt`: five `key: value` lines a builder writes last, so the coordinator reads the outcome
 * without opening the transcript (idea builder-writes-result-file).
 * Usage: tsx tools/ci/builder-result.ts --gate gate:commit --gate-log <path> --exit 0 --reason <why, required with --gate skipped, max 200 chars> [--e2e-result <json> | --e2e "e2e ran on: PC"] [--followups "a,b"] --failing-first <test id> yes|no|n/a "<reason>"
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { E2eResult } from './e2e-result';
import { NO_GATE_LOG, defaultGateLog } from './gate-fast-log';
import { staleSrcTests } from './e2e-durations';
import { buildTestsIn } from './touched-specs';
import { flagValue } from './flag-arg';

const RESULT_KEYS = ['sha', 'gate', 'e2e', 'followups', 'worktree clean'] as const;
/** Sixth line, written since builder-result-clean-recheck; older five-line files still parse. */
const STATUS_HASH_KEY = 'status hash';
/** Seventh line (idea builder-result-failing-first-field): did the new test fail without the change. */
const FAILING_FIRST_KEY = 'failing first';
export const FAILING_FIRST_MISSING = 'MISSING (no --failing-first given)';
export const RESULT_FILE = join('.scratch', 'builder-result.txt');

export const GATE_LABELS = ['gate:commit', 'gate:fast', 'check:builder', 'check:pc', 'fallback', 'skipped'] as const;
export const FALLBACK_LABEL = 'NOT a full gate:commit (fallback)';

export const SKIP_REASON_MAX = 200;

/** Pure: free-text skip reason on one line (newlines and runs of blanks become one space), trimmed, at most SKIP_REASON_MAX chars. */
export function cleanSkipReason(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, SKIP_REASON_MAX).trim();
}

/** Pure: a log holding the cpu-fallback marker forces the fallback label whatever the caller passed; unknown labels are refused (null). */
export function resolveGateLabel(gate: string, logText: string, skipReason = ''): string | null {
  if (logText.includes('NOT a full gate:commit')) return FALLBACK_LABEL;
  if (!(GATE_LABELS as readonly string[]).includes(gate)) return null;
  // A skip says why (by instruction, docs-only, ...), so it reads differently from the fallback that needs a full run before merge.
  if (gate === 'skipped') {
    const why = cleanSkipReason(skipReason);
    return why ? `skipped (${why})` : null; // a skip without a reason is refused (exit 2 in main)
  }
  return gate === 'fallback' ? FALLBACK_LABEL : gate;
}

export interface BuilderResult {
  sha: string;
  gate: string;
  exit: number;
  e2e: string;
  followups: string[];
  clean: boolean;
  /** `stray helper: <pid> <command>` lines (see strayHelperLines); kept on the clean line so the file stays five lines. */
  strays?: string[];
  /** `statusHash(porcelain)` taken when the result was written. */
  statusHash?: string;
  /** The `failing first` value (see parseFailingFirst); the line is written only when set, after the status hash. */
  failingFirst?: string;
}

const FAILING_FIRST_VERDICTS = ['yes', 'no', 'n/a'];

/**
 * Pure: `--failing-first <test id> yes|no|n/a "<reason>"` (three tokens after the flag; the reason may be left off for `yes`).
 * `value` is the one-line text `<id>: <verdict>[ (<reason>)]`; `absent` when the flag is not given; `error` for a bad verdict,
 * a missing test id, or `no`/`n/a` without a reason (the whole point is saying why it was not confirmed).
 */
export function parseFailingFirst(argv: readonly string[]): { value?: string; absent?: true; error?: string } {
  const i = argv.indexOf('--failing-first');
  if (i < 0) return { absent: true };
  const [id, verdict, ...rest] = argv.slice(i + 1, i + 4);
  const reason = rest.join(' ').replace(/\s+/g, ' ').trim();
  const usage = 'usage: --failing-first <test id> yes|no|n/a "<reason>"';
  if (!id || id.startsWith('--') || !verdict || !FAILING_FIRST_VERDICTS.includes(verdict)) return { error: `error: bad --failing-first (need a test id and yes|no|n/a)\n${usage}` };
  if (reason.startsWith('--')) return { error: `error: bad --failing-first reason\n${usage}` };
  if (verdict !== 'yes' && !reason) return { error: `error: --failing-first ${verdict} needs a reason\n${usage}` };
  return { value: `${id}: ${verdict}${reason ? ` (${reason})` : ''}` };
}

/** Pure: short fingerprint of `git status --porcelain` text, so a later tree change shows up even when clean stays "no". */
export function statusHash(porcelain: string): string {
  return createHash('sha1').update(porcelain.trim()).digest('hex').slice(0, 12);
}

/** Pure: the five RESULT_KEYS lines in order, plus a `status hash` line when the result carries one. */
export function formatBuilderResult(r: BuilderResult): string {
  const lines = [
    `sha: ${r.sha}`,
    `gate: ${r.gate} | exit ${r.exit}`,
    `e2e: ${r.e2e || 'none'}`,
    `followups: ${r.followups.length ? r.followups.join(', ') : 'none'}`,
    `worktree clean: ${r.clean ? 'yes' : 'no'}${r.strays?.length ? ` | ${r.strays.join(' | ')}` : ''}`,
    ...(r.statusHash ? [`${STATUS_HASH_KEY}: ${r.statusHash}`] : []),
    ...(r.failingFirst ? [`${FAILING_FIRST_KEY}: ${r.failingFirst}`] : []),
  ];
  return lines.join('\n') + '\n';
}

export type ParsedBuilderResult = Record<(typeof RESULT_KEYS)[number], string> & { 'status hash'?: string; 'failing first'?: string };

/** Pure: reads the lines back (five, or six with the status hash); null when the text is not a well-formed result. */
export function parseBuilderResult(text: string): ParsedBuilderResult | null {
  const lines = text.trimEnd().split('\n');
  if (lines.length < RESULT_KEYS.length || lines.length > RESULT_KEYS.length + 2) return null;
  const out = {} as ParsedBuilderResult;
  for (const [i, k] of RESULT_KEYS.entries()) {
    const l = lines[i] ?? '';
    if (!l.startsWith(`${k}: `)) return null;
    out[k] = l.slice(k.length + 2);
  }
  const extra = [STATUS_HASH_KEY, FAILING_FIRST_KEY] as const;
  for (const [j, l] of lines.slice(RESULT_KEYS.length).entries()) {
    const k = extra[j] as (typeof extra)[number];
    if (!l.startsWith(`${k}: `)) return null;
    out[k] = l.slice(k.length + 2);
  }
  return out;
}

/**
 * Pure: true when the stored result no longer matches the worktree (HEAD moved, the tree changed, or the clean flag flipped
 * since `builder:result` ran). A reader should report "stale" instead of trusting the stored "worktree clean" line.
 * `porcelain` is the live `git status --porcelain` text; a five-line legacy result is checked on sha and clean only.
 */
export function isBuilderResultStale(result: ParsedBuilderResult, headSha: string, porcelain: string): boolean {
  if (result.sha !== headSha.trim()) return true;
  if (result['worktree clean'] !== (porcelain.trim() === '' ? 'yes' : 'no')) return true;
  const h = result[STATUS_HASH_KEY];
  return h !== undefined && h !== statusHash(porcelain);
}

/** Writes `<root>/.scratch/builder-result.txt` via a temp name in the same dir plus rename, so a crash never leaves a half-written result. */
export function writeResultAtomic(root: string, text: string, write: (path: string, data: string) => void = writeFileSync): string {
  const dest = join(root, RESULT_FILE);
  const tmp = `${dest}.${process.pid}.tmp`;
  mkdirSync(join(root, '.scratch'), { recursive: true });
  try {
    write(tmp, text);
    renameSync(tmp, dest);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
  return dest;
}

/** Pure: one line from the typed router result, e.g. `red 1 tests/e2e/a.spec.ts:12 run abc1234 pc next: ...`; null when it is not one. */
export function renderE2eResult(text: string): string | null {
  let r: Partial<E2eResult>;
  try {
    r = JSON.parse(text) as Partial<E2eResult>;
  } catch {
    return null;
  }
  if (typeof r.code !== 'number' || typeof r.verdict !== 'string' || typeof r.runSha !== 'string') return null;
  const failing = r.failing?.length ? r.failing.join(',') : 'none';
  const tags = `${r.flaky ? ' flaky' : ''}${r.knownRed ? ' known-red' : ''}`;
  return `${r.verdict === 'ok' ? 'pass' : r.verdict} ${r.code} ${failing} run ${r.runSha.slice(0, 7)} ${r.machine ?? '?'}${tags} next: ${r.next ?? 'none'}`.replace(/\s+/g, ' ');
}

/** Reads the gate log; a missing or unreadable path is a one-line warning and an empty log (the result is still written), never a crash. */
export function readGateLog(path: string | undefined, read: (p: string) => string = (p) => readFileSync(p, 'utf8'), warn: (m: string) => void = console.error): string {
  if (!path) return '';
  try {
    return read(path);
  } catch {
    warn(`warning: gate log missing or unreadable: ${path} (result written without it)`);
    return '';
  }
}

/**
 * Pure-ish: the gate log for a claimed gate. A skip has nothing to log, so no path, `none` or a missing file is fine and silent.
 * Any other gate must name a readable log; otherwise `error` says so (main exits 1), so a claimed pass without a log cannot slip through.
 */
export function loadGateLog(gate: string, path: string | undefined, read: (p: string) => string = (p) => readFileSync(p, 'utf8')): { text: string; error: string | null } {
  const none = !path || path === 'none';
  if (gate === 'skipped') {
    if (none) return { text: '', error: null };
    try {
      return { text: read(path), error: null };
    } catch {
      return { text: '', error: null };
    }
  }
  if (none) return { text: '', error: `error: --gate ${gate} needs --gate-log <path of the gate output> (only --gate skipped may omit it)` };
  try {
    return { text: read(path), error: null };
  } catch {
    return { text: '', error: `error: --gate ${gate} but the gate log is missing or unreadable: ${path}` };
  }
}

export const SRC_TESTS_FIX = 'corepack pnpm e2e:durations -- --sync-src --write';

/**
 * Pure: when the branch diff touches a `tests/e2e/` spec file, one line per spec whose recorded `srcTests` in tools/ci/e2e-durations.json
 * differs from the tree, plus the fix command (a stale count turns main red via tests/repo/touched-specs.test.ts; idea e2e-srctests-stale-detect-early).
 * No spec in the diff: nothing is checked, `[]`.
 */
export function srcTestsStaleLines(changed: string[], durations: Parameters<typeof staleSrcTests>[0], testsIn: (spec: string) => number): string[] {
  if (!changed.some((f) => /^tests\/e2e\/.+\.spec\.ts$/.test(f))) return [];
  const stale = staleSrcTests(durations, testsIn);
  if (!stale.length) return [];
  return [...stale.map((r) => `error: stale srcTests in tools/ci/e2e-durations.json: ${r.spec} recorded ${String(r.recorded ?? 'none')}, tree has ${r.actual}`), `fix: ${SRC_TESTS_FIX} (then commit tools/ci/e2e-durations.json)`];
}

/** Real readers for the srcTests guard; tests inject failing ones. */
export const srcTestsReaders = {
  changed: (): string[] => execFileSync('git', ['diff', '--name-only', 'main...HEAD'], { encoding: 'utf8' }).split('\n').filter(Boolean),
  durations: (): Parameters<typeof staleSrcTests>[0] => JSON.parse(readFileSync('tools/ci/e2e-durations.json', 'utf8')) as Parameters<typeof staleSrcTests>[0],
};

/**
 * Reads the branch diff against main and the durations file. A git or read failure checks nothing and never blocks (the exit code is unchanged),
 * but prints one stderr line `guard skipped: <what> unreadable` so a builder does not report clean on a silently disabled guard.
 */
export function checkSrcTestsInBranch(readers: typeof srcTestsReaders = srcTestsReaders, warn: (line: string) => void = (l) => console.error(l)): string[] {
  let changed: string[];
  try {
    changed = readers.changed();
  } catch {
    warn('guard skipped: git diff main...HEAD unreadable');
    return [];
  }
  let durations: Parameters<typeof staleSrcTests>[0];
  try {
    durations = readers.durations();
  } catch {
    warn('guard skipped: tools/ci/e2e-durations.json unreadable');
    return [];
  }
  try {
    return srcTestsStaleLines(changed, durations, buildTestsIn());
  } catch {
    warn('guard skipped: spec test counts unreadable');
    return [];
  }
}

/**
 * Warn when a commit subject on the branch ends `(<slug>)` and the idea file is still under ideas/brainstorm (or in-progress): the builder skipped
 * `idea:move <slug> done`, so the merge leaves a "merged but idea not moved to done" line in `pool:check --next` (idea merged-ideas-housekeeping).
 * Filing commits (Add/File/Close idea) are exempt, as is an idea whose status is partial or open.
 */
export function unmovedIdeaWarnings(subjects: readonly string[], exists: (rel: string) => boolean, read: (rel: string) => string = () => ''): string[] {
  const out = new Set<string>();
  for (const s of subjects) {
    const m = /\(([a-z0-9][a-z0-9-]*)\)\s*$/.exec(s);
    if (!m || /^(?:Add|File|Close) (?:idea|ideas)\b/i.test(s)) continue;
    const slug = m[1] as string;
    for (const dir of ['brainstorm', 'in-progress']) {
      const rel = `ideas/${dir}/${slug}.md`;
      if (exists(rel) && !/^status:\s*(?:partial|open)/im.test(read(rel))) out.add(`warning: ${slug} is merged-by-subject but ${rel} is not moved to done; run: pnpm idea:move ${slug} done`);
    }
  }
  return [...out];
}

/**
 * Pure: `stray helper: <pid> <command>` for each process in a `ps -Ao pid,command` listing whose command line holds `wait-until.sh` and the
 * worktree path (a polling helper a builder started and left running, which notifies the coordinator after the final report). Warn only.
 * `ownPid` is skipped.
 */
export function strayHelperLines(psOutput: string, root: string, ownPid: number = process.pid): string[] {
  const out: string[] = [];
  for (const line of psOutput.split('\n')) {
    const m = /^\s*(\d+)\s+(.*\S)\s*$/.exec(line);
    if (!m) continue;
    const pid = Number(m[1]);
    const cmd = m[2] as string;
    if (pid === ownPid || !cmd.includes('wait-until.sh') || !cmd.includes(root)) continue;
    out.push(`stray helper: ${pid} ${cmd}`);
  }
  return out;
}

/** Default process lister; a failure lists nothing (the check never blocks the result). */
function listProcesses(): string {
  try {
    return execFileSync('ps', ['-Ao', 'pid,command'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return '';
  }
}

function arg(argv: string[], name: string): string | undefined {
  return flagValue(argv, `--${name}`);
}

/** Pure: a gate exit code from the `--exit` text: plain decimal digits only, 0..255; NaN otherwise (empty, `1e0`, `0x0`, ` 3`, `-1`, `256`, absent). */
export function parseExitCode(v: string | undefined): number {
  const n = v !== undefined && /^\d+$/.test(v) ? Number(v) : NaN;
  return n <= 255 ? n : NaN;
}

/** Pure: the usage error; names each missing or invalid required flag and shows a one-line example. */
export function usageMessage(badGate: boolean, badExit: boolean): string {
  const missing = [badGate ? '--gate (a label, or --reason for skipped)' : '', badExit ? '--exit <n> (integer gate exit code)' : ''].filter(Boolean).join(' and ');
  return `error: missing or invalid ${missing}\nexample: builder:result --gate gate:fast --exit 3\nusage: tsx tools/ci/builder-result.ts --gate <${GATE_LABELS.join('|')}> [--gate-log <path>, required unless skipped] [--reason <why>, required for skipped] --exit <n> [--e2e <line>] [--followups a,b] --failing-first <test id> yes|no|n/a "<reason>"`;
}

const KNOWN_FLAGS = ['gate', 'gate-log', 'reason', 'skip-reason', 'exit', 'e2e', 'e2e-result', 'followups', 'failing-first'];

/** Pure: the `--flag` tokens (name before any `=`) that are not in KNOWN_FLAGS. */
export function unknownFlags(argv: readonly string[]): string[] {
  return argv.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')[0] ?? '').filter((n) => !KNOWN_FLAGS.includes(n)).map((n) => `--${n}`);
}

function main(): number {
  const argv = process.argv.slice(2);
  const unknown = unknownFlags(argv);
  if (unknown.length) {
    console.error(`error: unknown flag ${unknown.join(', ')}\n${usageMessage(false, false).split('\n').slice(1).join('\n')}`);
    return 2;
  }
  const exit = parseExitCode(arg(argv, 'exit'));
  const gateArg = arg(argv, 'gate') ?? '';
  const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8' });
  const given = arg(argv, 'gate-log');
  let logPath = given;
  let noLog = false;
  if (gateArg === 'gate:fast' && (!given || given === 'none')) {
    const mtime = (p: string): number | undefined => { try { return statSync(p).mtimeMs; } catch { return undefined; } };
    logPath = defaultGateLog(gateArg, given, git(['rev-parse', '--show-toplevel']).trim(), Number(git(['log', '-1', '--format=%ct']).trim()) * 1000, mtime);
    noLog = !logPath;
  }
  const log = noLog ? { text: '', error: null } : loadGateLog(gateArg, logPath);
  const label = resolveGateLabel(gateArg, log.text, arg(argv, 'reason') ?? arg(argv, 'skip-reason') ?? '');
  const gate = label && noLog ? `${label} (${NO_GATE_LOG})` : label;
  if (!gate || Number.isNaN(exit)) {
    console.error(usageMessage(gate === null, Number.isNaN(exit)));
    return 2;
  }
  if (log.error) {
    console.error(log.error);
    return 1;
  }
  const stale = checkSrcTestsInBranch();
  if (stale.length) {
    for (const l of stale) console.error(l);
    return 1;
  }
  const ff = parseFailingFirst(argv);
  if (ff.error) {
    console.error(ff.error);
    return 2;
  }
  if (ff.absent) console.error('warning: no --failing-first <test id> yes|no|n/a "<reason>": the result says MISSING; run the new test with the change reverted and report it');
  const e2eResultPath = arg(argv, 'e2e-result');
  let e2eText = '';
  if (e2eResultPath) {
    try { e2eText = readFileSync(e2eResultPath, 'utf8'); } catch {
      console.error(`--e2e-result ${e2eResultPath}: cannot read`);
      return 2;
    }
  }
  const e2e = e2eResultPath ? renderE2eResult(e2eText) : (arg(argv, 'e2e') ?? '');
  if (e2e === null) {
    console.error(`--e2e-result ${e2eResultPath}: not a typed e2e result JSON`);
    return 2;
  }
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const strays = strayHelperLines(listProcesses(), root);
  for (const l of strays) console.error(l);
  const porcelain = git(['status', '--porcelain']);
  const text = formatBuilderResult({
    sha: git(['rev-parse', 'HEAD']).trim(),
    gate,
    exit,
    e2e,
    followups: (arg(argv, 'followups') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    clean: porcelain.trim() === '',
    strays,
    statusHash: statusHash(porcelain),
    failingFirst: ff.value ?? FAILING_FIRST_MISSING,
  });
  let branchSubjects: string[] = [];
  try { branchSubjects = git(['log', '--format=%s', 'main..HEAD']).split('\n'); } catch { /* no main branch (a scratch repo): nothing to check */ }
  for (const w of unmovedIdeaWarnings(branchSubjects, (rel) => existsSync(join(root, rel)), (rel) => readFileSync(join(root, rel), 'utf8'))) console.error(w);
  writeResultAtomic(root, text);
  process.stdout.write(text);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main());
