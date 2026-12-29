/** Pure gate helpers (args, refusal, fingerprints, stamps pruning); split out of gate.ts, which re-exports them. */
import { createHash } from 'node:crypto';
import { grepFor, isE2eRelevant, type Rules, type Selection } from './touched-specs';
import { currentPlatform } from './platform';

export type Env = Readonly<Record<string, string | undefined>>;

export const T1_STEPS = ['lint', 'typecheck', 'depcruise', 'test', 'test:dom', 'test:legacy', 'build', 'size:check'] as const;
/** Exit code recorded for a stage that did not run because a stage it needs failed (size:check needs build). */
export const SKIPPED_EXIT = 90;
export const SKIP_BUILD_FAILED = 'skipped: build failed';
/** Why a stage must not run given the results so far: size:check measures the build output, so a red build skips it; null otherwise. */
export function skipReason(step: string, results: readonly { name: string; code: number }[]): string | null {
  return step === 'size:check' && results.some((r) => r.name === 'build' && r.code !== 0) ? SKIP_BUILD_FAILED : null;
}
export const NEUTRAL = ['tools/ci/long-gate-status.json', 'tools/ci/e2e-durations.json', 'ideas/brainstorm/long-gate-*.md', '.claude/agent-memory'];
const KEEP = 200;
export const WARN_SEC = 300;
const HOOK_MAX_MEDIAN_SEC = 600;

export class UsageError extends Error {}

export interface Args {
  kind: 'commit' | 'push';
  keepGoing: boolean;
  full: boolean;
  fromPush: boolean;
  force: boolean;
  hook: boolean;
  json: boolean;
  noStamp: boolean;
  base?: string;
  budget?: number;
  maxTests?: number;
  dryRun: boolean;
  verify: boolean;
}

export function parseArgs(argv: readonly string[]): Args {
  const rest = argv.filter((a) => a !== '--');
  const kind = rest[0];
  if (kind !== 'commit' && kind !== 'push') throw new UsageError('usage: gate.ts <commit|push> [flags]');
  const a: Args = { kind, keepGoing: false, full: false, fromPush: false, force: false, hook: false, json: false, noStamp: false, dryRun: false, verify: false };
  const num = (flag: string, v: string | undefined): number => {
    const n = v !== undefined && /^[0-9]+$/.test(v) ? Number(v) : NaN;
    if (!Number.isSafeInteger(n) || n <= 0) throw new UsageError(`${flag} needs a positive integer (digits only)`);
    return n;
  };
  for (let i = 1; i < rest.length; i++) {
    const f = rest[i] as string;
    const only = (k: 'commit' | 'push'): void => {
      if (kind !== k) throw new UsageError(`${f} is only valid for ${k}`);
    };
    if (f === '--keep-going') a.keepGoing = true;
    else if (f === '--full') a.full = true;
    else if (f === '--no-stamp') a.noStamp = true;
    else if (f === '--force') {
      only('commit');
      a.force = true;
    } else if (f === '--hook') {
      only('commit');
      a.hook = true;
    } else if (f === '--json') {
      only('commit');
      a.json = true;
    } else if (f === '--dry-run' || f === '--explain') {
      only('push');
      a.dryRun = true;
    } else if (f === '--verify') {
      only('push');
      a.verify = true;
    } else if (f === '--base') {
      only('push');
      const v = rest[++i];
      if (!v) throw new UsageError('--base needs a ref');
      a.base = v;
    } else if (f === '--budget') {
      only('push');
      a.budget = num(f, rest[++i]);
    } else if (f === '--max-tests') {
      only('push');
      a.maxTests = num(f, rest[++i]);
    } else throw new UsageError(`unknown flag ${f}`);
  }
  return a;
}

/** Why `gate:push` must not run here, or undefined. The router alone picks the machine; the gate never forces one. */
export function refusal(env: Env, alias: string | undefined): string | undefined {
  if (env['CI']) return 'CI is set: it forces a local run; unset CI';
  if (env['TTE_E2E_LOCAL']) return 'TTE_E2E_LOCAL is set: gate:push never forces a local run; unset it';
  if (env['TTE_ALLOW_MAC_E2E']) return 'TTE_ALLOW_MAC_E2E is set: gate:push never forces the Mac; unset it';
  if (!alias) return 'no PC configured: git config tte.remote <alias> or TTE_REMOTE (docs/TESTING.md, Routing e2e to the PC)';
  return undefined;
}

export function childEnv(env: Env): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = { ...env };
  for (const k of ['CI', 'TTE_E2E_LOCAL', 'TTE_ALLOW_MAC_E2E']) delete out[k];
  return out;
}

export function routerArgv(sel: Pick<Selection, 'specs'>): string[] {
  return ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--', '--grep', grepFor(sel.specs)];
}

export interface RanOn {
  where: 'PC' | 'Mac' | 'nowhere';
  jobId?: string;
  code: number;
  line: string;
}
export function parseRanOn(stderr: string): RanOn | undefined {
  const all = [...stderr.matchAll(/^e2e ran on: (.+) -> exit (\d+)$/gm)];
  const m = all[all.length - 1];
  if (!m) return undefined;
  const text = m[1] as string;
  const where = text.startsWith('PC') ? 'PC' : text.startsWith('Mac') ? 'Mac' : text.startsWith('nowhere') ? 'nowhere' : undefined;
  if (!where) return undefined;
  const job = /(?:queue )?job (?:raw-)?([^\s,)]+)[,)]/.exec(text)?.[1];
  return { where, ...(job ? { jobId: job } : {}), code: Number(m[2]), line: `${text} -> exit ${m[2] as string}` };
}

const NEUTRAL_RE = [/^tools\/ci\/long-gate-status\.json$/, /^tools\/ci\/e2e-durations\.json$/, /^ideas\/brainstorm\/long-gate-[^/]*\.md$/, /^\.claude\/agent-memory(\/|$)/];
export const isT1Neutral = (path: string): boolean => NEUTRAL_RE.some((r) => r.test(path));

/** Hash of the e2e-relevant blobs in `git ls-tree -r HEAD` output (docs, ideas and other non-e2e paths do not move it). */
export function e2eFingerprint(lsTree: string, rules: Rules): string {
  const rows: string[] = [];
  for (const line of lsTree.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab < 0) continue;
    const path = line.slice(tab + 1);
    if (isE2eRelevant(path, rules)) rows.push(`${line.slice(0, tab).split(' ')[2] as string} ${path}`);
  }
  return createHash('sha1').update(rows.sort().join('\n')).digest('hex');
}

export function pushVerify(o: { changed: string[]; rules: Rules; stampPass: boolean; fp: string; base: string }): { ok: boolean; message?: string } {
  const rel = o.changed.filter((f) => isE2eRelevant(f, o.rules));
  if (rel.length === 0 || o.stampPass) return { ok: true };
  return {
    ok: false,
    message: `push blocked: no passing gate:push for ${o.fp.slice(0, 7)} (${rel.length} e2e-relevant files changed since ${o.base.slice(0, 7)}). Run: corepack pnpm gate:push (15-30 min; Bash run_in_background), then push again.`,
  };
}

/** The hook may run T1 itself unless the median of the last three stamps (newest first) is over 10 minutes. */
export function hookMayRunT1(stamps: readonly { totalSec: number }[]): boolean {
  if (stamps.length < 3) return true;
  const last = stamps.slice(0, 3).map((s) => s.totalSec).sort((x, y) => x - y);
  return (last[1] as number) <= HOOK_MAX_MEDIAN_SEC;
}

/** Names to delete so only the newest `keep` remain; `names` are sorted newest first by the caller. */
export function pruneList(names: readonly string[], keep = KEEP): string[] {
  return names.slice(keep);
}

export function summaryLine(o: { pass: boolean; specs: number; tests: number; estSec: number; ranOn?: string }): string {
  return `gate:push: ${o.pass ? 'pass' : 'fail'} (${o.specs} specs, ${o.tests} tests, est ${o.estSec} s; e2e ran on: ${o.ranOn ?? 'unknown'})`;
}

/** Test files named in vitest-style `FAIL  path/to/x.test.ts` lines of a step's output tail (deduped, in order). */
export function failingFiles(tail: string): string[] {
  const out: string[] = [];
  for (const m of tail.matchAll(/^\s*(?:FAIL|❯)\s+(?:\S+\s+)?([\w./@-]+\.(?:test|spec)\.[cm]?[tj]sx?)/gm)) {
    const f = m[1] as string;
    if (!out.includes(f)) out.push(f);
  }
  return out;
}

export type GateSummary = {
  schema: 1;
  pass: boolean;
  totalSec: number;
  head: string;
  finishedAt: string;
  node: string;
  platform: string;
  arch: string;
  steps: { name: string; ok: boolean; exit: number; sec: number; failingFiles: string[]; firstError: string }[];
  /** False while the run is in progress (a summary left like this means the run died before finishing). */
  complete: boolean;
  /** Steps started but not finished when this was written. */
  running: string[];
  /** Free RAM (MB) and disk (GB) when written; -1 when unknown. */
  freeRamMb: number;
  freeDiskGb: number;
  /** 1-minute load average (2 decimals) and the number of other live CPU-slot holders when written; -1 when unknown. */
  load1: number;
  overlapGates: number;
};

// --- crashed steps: a step that died (heap limit, signal) has no finding of its own, so its one-line detail says why ---

const ESC_SEQ = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const STAGE_PREFIX = /^\[([\w:-]+)\] /;
const OOM = 'ran out of memory (Node heap limit)';
const HEAP_LINE = /^\s*(?:FATAL ERROR: .*JavaScript heap out of memory|(?:Error(?: \[ERR_WORKER_OUT_OF_MEMORY\])?: )?Worker terminated due to reaching memory limit: JS heap out of memory)/;
/** pnpm's own words, or the line the step runners add when the child dies of a signal. */
const SIGNAL_LINE = /^(?:\s*(?:(?:ERR_PNPM_\w+|ELIFECYCLE)\s+)?Command (?:was killed with|failed with signal) "?|gate: [\w:-]+ killed by )(SIG[A-Z]+)\b/;
/** The line crashLine writes, so a later reader of the log takes it as it stands. */
const CRASH_LINE = /^\s*([\w:-]+): (ran out of memory \(Node heap limit\)|killed by SIG[A-Z]+), no \1 finding$/;
const FINDING_LINES: readonly RegExp[] = [
  /\berror TS\d+:/, // tsc
  /^\s+\d+:\d+\s+error\s+\S/, // eslint stylish
  /^\/?[\w@./-]+\.\w+:\d+:\d+:?\s+error\b/, // eslint unix
  /^\s*(?:FAIL|×|✗)\s+(?:\|[^|]+\|\s+)?(?:src|tests|tools)\//, // vitest file
  /^\s*×\s+\S/, // vitest case
  /^\s*AssertionError\b/,
  /^\s*error [\w-]+: \S/, // depcruise
  /^size:check FAILED\b/,
];
const EXIT_SIGNAL: Readonly<Record<number, string>> = { 134: 'SIGABRT', 137: 'SIGKILL', 139: 'SIGSEGV' };

/** A log line without ANSI colour and without its `[stage] ` prefix. */
export const plainLine = (raw: string): string => raw.replace(ESC_SEQ, '').replace(STAGE_PREFIX, '').trimEnd();

export const isCrashLine = (line: string): boolean => CRASH_LINE.test(plainLine(line));

const hasFinding = (lines: readonly string[]): boolean => lines.some((l) => FINDING_LINES.some((p) => p.test(plainLine(l))));

/** Why a step died, from its output or exit code; the heap limit beats the SIGABRT it ends with. Null when it did not die. */
export function crashReason(output: string, exitCode?: number): string | null {
  let why: string | null = null;
  for (const raw of output.split('\n')) {
    const l = plainLine(raw);
    const told = CRASH_LINE.exec(l)?.[2];
    if (told === OOM || HEAP_LINE.test(l)) return OOM;
    const sig = SIGNAL_LINE.exec(l)?.[1];
    why = told ?? (sig ? `killed by ${sig}` : why);
  }
  const fromExit = exitCode === undefined ? undefined : EXIT_SIGNAL[exitCode];
  return why ?? (fromExit ? `killed by ${fromExit}` : null);
}

/** `<step>: <why>, no <step> finding` for a failed step that died without reporting anything; null otherwise (a real finding wins). */
export function crashLine(step: string, output: string, exitCode?: number): string | null {
  const why = crashReason(output, exitCode);
  return why && !hasFinding(output.split('\n')) ? `${step}: ${why}, no ${step} finding` : null;
}

/** The stages a gate table in the log shows as `ok`: whatever they printed is neither a crash nor a finding. */
function passedStages(log: string): Set<string> {
  return new Set([...log.replace(ESC_SEQ, '').matchAll(/^ {2}ok {3}([\w:-]+) +[\d.]+ s$/gm)].map((m) => m[1] as string));
}

/** The log lines of every stage that did not pass, still carrying their prefixes. */
export function unpassedLines(log: string): string[] {
  const passed = passedStages(log);
  return log.split('\n').filter((l) => !passed.has(STAGE_PREFIX.exec(l.replace(ESC_SEQ, ''))?.[1] ?? ''));
}

export const logHasFinding = (log: string): boolean => hasFinding(unpassedLines(log));

/** The tool of an unprefixed, unheaded log, from the command pnpm says was killed. */
function toolStep(lines: readonly string[]): string {
  const cmd = lines.map((l) => /Command was killed with SIG[A-Z]+[^:]*: (.*)$/.exec(l)?.[1]).find(Boolean) ?? '';
  if (/\beslint\b/.test(cmd)) return 'lint';
  if (/\bvitest\b/.test(cmd)) return 'test';
  return /\btsc\b/.test(cmd) ? 'typecheck' : 'check';
}

/**
 * crashLine for every stage of a whole job log. A line belongs to its `[stage] ` prefix, else to the last
 * `gate:commit: <stage> ...` header; with neither, the stage is named after the killed command.
 */
export function logCrashes(log: string): string[] {
  const told: string[] = [];
  const stages = new Map<string, string[]>();
  let header = '';
  for (const raw of unpassedLines(log)) {
    const line = raw.replace(ESC_SEQ, '').trimEnd();
    header = /^gate:commit: ([\w:-]+) \.\.\.$/.exec(line)?.[1] ?? header;
    if (isCrashLine(line)) {
      told.push(plainLine(line).trim());
      continue;
    }
    // SIGTERM and SIGINT in a job log are our own fail-fast or a cancel, not a step that died
    if (SIGNAL_LINE.test(plainLine(line)) && /SIG(?:TERM|INT)\b/.test(line)) continue;
    const stage = STAGE_PREFIX.exec(line)?.[1] ?? header;
    const lines = stages.get(stage) ?? [];
    if (lines.length === 0) stages.set(stage, lines);
    lines.push(plainLine(line));
  }
  const passed = passedStages(log);
  for (const [stage, lines] of stages) {
    const step = stage || toolStep(lines);
    // a gate:fast report already names the step under the raw line, which alone cannot
    const unnamed = step === 'check' && told.length > 0;
    const line = passed.has(step) || unnamed ? null : crashLine(step, lines.join('\n'));
    if (line) told.push(line);
  }
  return [...new Set(told)];
}

/** First line of a step's output tail that looks like a cause (error, FAIL, assertion), trimmed; '' when none. */
export function firstErrorLine(tail: string): string {
  const lines = tail.split('\n');
  for (const [i, raw] of lines.entries()) {
    const l = raw.trim();
    if (!/\b(?:error|FAIL|FAILED|AssertionError|ERR_|Cannot find)\b/.test(l)) continue;
    // a bare `<step> FAILED:` header (size:check) carries its cause on the next line
    const next = l.endsWith('FAILED:') ? (lines.slice(i + 1).find((x) => x.trim() !== '') ?? '').trim() : '';
    return (next ? `${l} ${next}` : l).slice(0, 200);
  }
  return '';
}

const num = (v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? -1 : v);

/** Machine-readable per-step result of a gate:commit run (pure; the caller writes it to the tte-gate dir). */
export function buildGateSummary(o: {
  results: readonly { name: string; sec: number; code: number }[];
  tails?: Readonly<Record<string, string>>;
  /** Full output per step when the caller has it: the crash reason can be thousands of lines above the tail. */
  outputs?: Readonly<Record<string, string>>;
  totalSec: number;
  head: string;
  finishedAt: string;
  node?: string;
  platform?: string;
  arch?: string;
  complete?: boolean;
  running?: readonly string[];
  freeRamMb?: number;
  freeDiskGb?: number;
  load1?: number;
  overlapGates?: number;
}): GateSummary {
  const died = (r: { name: string; code: number }): string | null =>
    crashLine(r.name, o.outputs?.[r.name] ?? o.tails?.[r.name] ?? '', r.code)?.slice(r.name.length + 2) ?? null;
  const steps = o.results.map((r) => ({
    name: r.name,
    ok: r.code === 0,
    exit: r.code,
    sec: r.sec,
    failingFiles: r.code === 0 ? [] : failingFiles(o.tails?.[r.name] ?? ''),
    firstError: r.code === 0 ? '' : died(r) ?? firstErrorLine(o.tails?.[r.name] ?? ''),
  }));
  return { schema: 1, pass: (o.complete ?? true) && steps.every((s) => s.ok), totalSec: o.totalSec, head: o.head, finishedAt: o.finishedAt,
    node: o.node ?? process.version, platform: o.platform ?? currentPlatform(), arch: o.arch ?? process.arch, steps,
    complete: o.complete ?? true, running: [...(o.running ?? [])], freeRamMb: o.freeRamMb ?? -1, freeDiskGb: o.freeDiskGb ?? -1,
    load1: num(o.load1), overlapGates: num(o.overlapGates) };
}
