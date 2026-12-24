// One-command coordinator tick (coordinator-loop.md rule 1): runs the fixed steps and prints a short summary.
// Exit codes: 0 ok; 23 = pool STARVED (`pool:check --next` shows <= 2 candidates; run rule 8). Distinct from nightly:diagnose 20-22 and slo:check 30-32.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defaultShadowPath, reportFile } from './evidence-shadow-report';
import { aheadBreachIn } from './slo-ahead';
import { lastVerdict } from './resubmit-verdict';
import { strayIdeasLine } from './coord-tick-stray';
import { topProcessesLine } from './coord-tick-top';
import { pcJobLine } from './coord-tick-pcjob';
import { freezeFirstLine, type FreezeInput } from './coord-tick-freeze';
import { builderGatesLine, collectBuilderLogs } from './builder-gates-line';
import { runAsync, streamSteps, type StreamStep } from './coord-tick-stream';
import { agentBranchLines, collectAgentBranches, type AgentBranch, type AgentBranchError } from './coord-tick-branches';

export interface StepResult {
  code: number;
  out: string;
  /** True when the step was killed by its time limit (shell() sets it); code is then 1. */
  timedOut?: boolean;
  /** The limit (ms) a timed-out step ran under; redLine falls back to STEP_TIMEOUT_MS. */
  timeoutMs?: number;
}
/** Merge count since the last tick, or the stamp sha that could not be read. */
export type MergeCount = number | { unknown: string };
export type Runner = (cmd: string) => StepResult;
export interface TickDeps {
  run: Runner;
  /** Optional: stored pc-gate status plus main sha, for the FREEZE first line. */
  gateFreeze?: () => { status: FreezeInput | null; mainSha: string | null };
  load1: () => number;
  /** Optional: the top-CPU-processes line for high load (empty string when none). */
  topProcesses?: (load1: number) => string;
  mergesSinceLastTick: () => MergeCount;
  /** Optional: worktree-agent-* branches for the nothing-to-merge / ready-to-merge lines. */
  agentBranches?: () => AgentBranch[] | AgentBranchError;
  /** Optional: raw `pool:check --locks` JSON, for the builders/scouts count line. */
  liveClaims?: () => string;
  /** Optional: evidence-shadow report lines (`reportFile`), for the one summary line. */
  shadowReport?: () => string[];
  /** Optional: the pending PC job's log text (null when none or unreadable), for the progress part of the PC line. */
  pcJobLog?: () => string | null;
  /** Optional: start time (ms) of the pending PC job, for the stall signal. */
  pcJobStartMs?: () => number | null;
  /** Optional: raw `git status --porcelain -- ideas/` of the main checkout, for the stray-idea-files warning. */
  strayIdeas?: () => string;
  /** Optional: text of the newest worktree .scratch/resubmit.log, for the resubmit verdict line. */
  resubmitLog?: () => string | null;
  /** Optional: output of the builder-gate collector (one PASS/FAIL line per newly finished check:builder PC job). */
  builderGates?: () => string;
  /** Optional: the builder-gates summary line (see builder-gates-line.ts). */
  builderGatesLine?: () => string | null;
  now?: () => number;
}

/** One line from the evidence-shadow report: its summary line (`N rows, A allow, R refuse, ...`) or `no shadow rows yet`. */
export function shadowLine(report: readonly string[]): string {
  return `evidence-shadow: ${report[report.length - 1] ?? 'no shadow rows yet'}`;
}

/** `pool:check --locks` output: the live claims. Not part of STEPS (it is an optional extra line). */
export const LOCKS_CMD = 'corepack pnpm -s pool:check --locks';

/** One line with running builders and scouts, counted as distinct claim slugs (scout* slugs are scouts); unreadable output is said so, never 0. */
export function agentCountsLine(out: string): string {
  let slugs: string[];
  try {
    const parsed: unknown = JSON.parse(out);
    if (!Array.isArray(parsed)) throw new Error('not a list');
    slugs = [...new Set(parsed.map((c: { slug?: unknown }) => String(c.slug ?? '')).filter((s) => s !== ''))];
  } catch {
    return 'agents: unknown (pool:check --locks output unreadable)';
  }
  const scouts = slugs.filter((s) => /^scout/.test(s));
  return `agents (live claims): ${String(slugs.length - scouts.length)} builders, ${String(scouts.length)} scouts`;
}

export const STEPS = {
  disk: 'sh tools/ci/disk-guard-tick.sh',
  probe: 'corepack pnpm -s pc:probe',
  gate: 'corepack pnpm -s pc:gate tick',
  show: 'corepack pnpm -s coord:show',
  ledger: 'corepack pnpm exec tsx tools/ci/pc-run-ledger.ts unseen --ack',
  diagnose: 'corepack pnpm -s nightly:diagnose',
  slo: 'corepack pnpm -s slo:check --diagnose-exit',
  next: 'corepack pnpm -s pool:check --next',
  install: 'corepack pnpm -s nightly:install --check',
  aheadGate: 'corepack pnpm -s pc:gate submit --force',
  aheadStatus: 'corepack pnpm -s nightly:status',
  aheadE2e: 'corepack pnpm -s nightly:submit',
} as const;

export const STEP_TIMEOUT_MS = 600000;

/** One RED detail line; a timed-out step is labelled TIMEOUT with its name and limit, not exit 1. */
export function redLine(name: string, s: StepResult): string | undefined {
  if (s.timedOut) return `RED ${name} TIMEOUT after ${String((s.timeoutMs ?? STEP_TIMEOUT_MS) / 1000)} s (killed)`;
  return s.code !== 0 ? `RED ${name} (exit ${String(s.code)}): ${last(s.out)}` : undefined;
}

export const STARVED_EXIT = 23;
export const STARVED_MAX = 2;

/** Counts `candidate` lines of `pool:check --next` output; `none` is 0. Other output (a bare ready.md slug) is not a starvation signal (null). */
export function countCandidates(out: string): number | null {
  const lines = out.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !/^(stale-ideas|held-done) \d+:/.test(l));
  const n = lines.filter((l) => /^candidate\s/.test(l)).length;
  if (n > 0) return n;
  return lines.length === 1 && lines[0] === 'none' ? 0 : null;
}

/** The one summary line when launchable candidates are at most STARVED_MAX, else undefined. */
export function starvedLine(nextOut: string): string | undefined {
  const n = countCandidates(nextOut);
  if (n === null || n > STARVED_MAX) return undefined;
  return `pool STARVED: ${String(n)} candidates; run rule 8 (scout: nightly Do next, known-red, follow-ups, split sim-held ideas)`;
}

export function mergesLine(m: MergeCount): string {
  return typeof m === 'number' ? `merges since last tick: ${String(m)}` : `merges: unknown (stamp ${m.unknown} unreadable)`;
}

/** Merge commits in prev..main; unknown when the stamp is not a sha or rev-list fails (gc, rewritten history). */
export function countMerges(run: Runner, prev: string): MergeCount {
  if (!/^[0-9a-f]{4,40}$/.test(prev)) return { unknown: prev === '' ? '(empty)' : prev };
  const res = run(`git rev-list --count --merges ${prev}..main`);
  const t = res.out.trim();
  return res.code === 0 && /^\d+$/.test(t) ? Number(t) : { unknown: prev };
}

const STALE_RE = /^stale-ideas \d+:/;
/** The `stale-ideas N: ...` line `pool:check --next` prints first, if any. */
export const staleIdeasOf = (nextOut: string): string | undefined => nextOut.split('\n').map((l) => l.trim()).find((l) => STALE_RE.test(l));
/** `stale-ideas: N (fix: <fix line>)` from the `stale-ideas N:` and `fix: ...idea:move` lines `pool:check --next` prints (staleIdeasLine, staleFixLine); undefined when N is 0. */
export const staleFixSummaryOf = (nextOut: string): string | undefined => {
  const lines = nextOut.split('\n').map((l) => l.trim());
  const n = /^stale-ideas (\d+):/.exec(lines.find((l) => STALE_RE.test(l)) ?? '')?.[1];
  const fix = lines.find((l) => /^fix: corepack pnpm -s idea:move /.test(l));
  return n && fix ? `stale-ideas: ${n} (${fix})` : undefined;
};
/** `stale-ideas-move: N (run: tsx tools/ci/idea-move-stale.ts in a worktree)`: the tick runs in the main checkout, which must not be written, so it only names the mover (idea-move-stale.ts); undefined when N is 0. */
export const staleMoveLineOf = (nextOut: string): string | undefined => {
  const n = /^stale-ideas (\d+):/.exec(staleIdeasOf(nextOut) ?? '')?.[1];
  return n && n !== '0' ? `stale-ideas-move: ${n} (run: tsx tools/ci/idea-move-stale.ts in a worktree)` : undefined;
};
const HELD_RE = /^held-done \d+:/;
/** The `held-done N: <slug> (<branch>), ...` line `pool:check --next` prints after the stale-ideas line, if any. */
export const heldDoneOf = (nextOut: string): string | undefined => nextOut.split('\n').map((l) => l.trim()).find((l) => HELD_RE.test(l));
const first = (s: string): string => s.split('\n').find((l) => l.trim() !== '')?.trim() ?? '(no output)';
const last = (s: string): string =>
  s
    .trim()
    .split('\n')
    .filter((l) => l.trim() !== '')
    .pop()
    ?.trim() ?? '(no output)';

const DIAGNOSE: Record<number, string> = {
  0: 'fine',
  20: 'NOT PUSHED: file the idea, claim, launch the brief, then run nightly:diagnose --mark',
  21: 'NOT PUSHED, already launched (marker set): launch nothing again',
  22: 'UNAVAILABLE (state unknown): report it, launch nothing on it',
};

export const HIGH_LOAD = 28;

export function tick(deps: TickDeps): string[] {
  const l0 = deps.load1();
  if (l0 >= HIGH_LOAD) return [`load ${l0.toFixed(1)}: no launch, no merges`];
  const r = (k: keyof typeof STEPS): StepResult => deps.run(STEPS[k]);
  const disk = r('disk');
  const probe = r('probe');
  const gate = r('gate');
  const show = r('show');
  const ledger = r('ledger');
  const diag = r('diagnose');
  const slo = deps.run(`${STEPS.slo} ${String(diag.code)}`);
  const next = r('next');
  const install = r('install');
  const details: string[] = [];
  const red = (name: string, s: StepResult): void => {
    const l = redLine(name, s);
    if (l) details.push(l);
  };
  red('disk-guard', disk);
  red('pc:probe', probe);
  red('pc:gate tick', gate);
  red('coord:show', show);
  red('pc-run ledger', ledger);
  red('pool:check --next', next);
  // Exit 3 = a defined launchd job is not loaded or stale (a merged schedule never installed): one line per job, same tick.
  const installRed = install.out.split('\n').filter((x) => /^RED nightly-install: /.test(x.trim()));
  if (install.code === 3 && installRed.length > 0) for (const l of installRed) details.push(l.trim());
  else red('nightly:install --check', install);
  const verdict = DIAGNOSE[diag.code] ?? `unknown exit ${String(diag.code)}`;
  if (diag.timedOut) details.push(`RED nightly:diagnose TIMEOUT after ${String((diag.timeoutMs ?? STEP_TIMEOUT_MS) / 1000)} s (killed)`);
  else if (diag.code !== 0) details.push(`ACTION nightly:diagnose exit ${String(diag.code)}: ${first(diag.out)}`);
  const sloBad = slo.out.split('\n').filter((l) => /^SLO /.test(l.trim()) && !/ \(acked\)/.test(l));
  for (const l of sloBad) details.push(`ACTION ${l.trim()}`);
  if (slo.timedOut) red('slo:check', slo);
  else if (slo.code !== 0 && sloBad.length === 0) details.push(`ACTION SLO exit ${String(slo.code)}: ${last(slo.out)}`);
  const sloWord = slo.code === 0 ? 'SLO ok' : slo.code === 30 ? `SLO warn ${String(Math.max(sloBad.length, 1))}` : `SLO BREACH ${String(Math.max(sloBad.length, 1))}`;
  // Rule 11: main 200+ commits ahead of origin/main: start the on-demand PC gate (high priority; a pending job is never doubled) and the full e2e now.
  if (aheadBreachIn(slo.out)) {
    const g = r('aheadGate');
    details.push(`ACTION ahead-200: on-demand pc:gate submit --force exit ${String(g.code)}: ${last(g.out)}`);
    const st = r('aheadStatus');
    if (/nightly e2e: pending for/.test(st.out)) details.push('ACTION ahead-200: full e2e already pending, not resubmitted');
    else {
      const e = r('aheadE2e');
      details.push(`ACTION ahead-200: on-demand nightly:submit exit ${String(e.code)}: ${last(e.out)}`);
    }
  }
  const overdue = show.out.split('\n').find((l) => /OVERDUE/.test(l));
  if (overdue) details.push(`ACTION ${overdue.trim()}`);
  let jobPart = '';
  try {
    const jl = deps.pcJobLog ? pcJobLine(deps.pcJobLog(), deps.pcJobStartMs?.() ?? null, deps.now ? deps.now() : Date.now()) : undefined;
    if (jl) jobPart = ` | ${jl}`;
  } catch { /* unreadable job log: print nothing extra */ }
  const l1 = l0;
  const summary = [
    `load1 ${l1.toFixed(1)}${l1 >= 28 ? ' (>= 28: launch nothing)' : ''}`,
    ...(deps.topProcesses?.(l1) ? [deps.topProcesses(l1)] : []),
    ...(deps.liveClaims ? [agentCountsLine(deps.liveClaims())] : []),
    `pc: ${first(probe.out)} | pc-gate: ${first(gate.out)}${jobPart} | ${sloWord}`,
    mergesLine(deps.mergesSinceLastTick()),
    `nightly:diagnose exit ${String(diag.code)}: ${verdict}`,
    ...(deps.shadowReport ? [shadowLine(deps.shadowReport())] : []),
    `launchable (pool:check --next): ${first(next.out.split('\n').filter((l) => !STALE_RE.test(l.trim()) && !HELD_RE.test(l.trim())).join('\n'))}`,
  ];
  let stray: string | null = null;
  try { stray = deps.strayIdeas ? strayIdeasLine(deps.strayIdeas()) : null; } catch { /* unreadable status: no warning */ }
  let resub: string | null = null;
  try { const t = deps.resubmitLog?.(); resub = t ? lastVerdict(t) : null; } catch { /* unreadable log: no line */ }
  const starved = starvedLine(next.out);
  const verdicts: string[] = [];
  try { for (const l of (deps.builderGates?.() ?? '').split('\n')) if (l.trim() !== '') verdicts.push(`BUILDER-GATE ${l.trim()}`); } catch { /* collector failed: no lines */ }
  const agents = deps.agentBranches ? agentBranchLines(deps.agentBranches()) : [];
  let gates: string | null = null;
  try { gates = deps.builderGatesLine?.() ?? null; } catch { /* unreadable log: no line */ }
  let freeze: string | null = null;
  try { const f = deps.gateFreeze?.(); freeze = f ? freezeFirstLine(f.status, f.mainSha) : null; } catch { /* unreadable status: no line */ }
  return [...(freeze ? [freeze] : []), ...summary, ...(starved ? [starved] : []), ...(staleIdeasOf(next.out) ? [staleIdeasOf(next.out) as string] : []), ...(staleFixSummaryOf(next.out) ? [staleFixSummaryOf(next.out) as string] : []), ...(staleMoveLineOf(next.out) ? [staleMoveLineOf(next.out) as string] : []), ...(heldDoneOf(next.out) ? [heldDoneOf(next.out) as string] : []), ...agents, ...(resub ? [resub] : []), ...(gates ? [gates] : []), ...(stray ? [stray] : []), ...verdicts, ...details];
}

function shell(cmd: string): StepResult {
  const p = spawnSync('sh', ['-c', cmd], { encoding: 'utf8', timeout: STEP_TIMEOUT_MS });
  const timedOut = p.status === null && (p.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
  return { code: p.status ?? 1, out: `${p.stdout}${p.stderr}`, ...(timedOut ? { timedOut } : {}) };
}

/** Log of the pending PC gate job via `pnpm gpu:log <id>` (job id from the pc-gate status file); null when no job is pending or anything fails. */
function realPcJobLog(): string | null {
  try {
    const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
    const st = JSON.parse(readFileSync(`${common}/tte-gate/pc-gate-status.json`, 'utf8')) as { state?: string; jobId?: string | null; rawId?: string | null };
    const id = st.jobId ?? st.rawId;
    if (st.state !== 'pending' || !id || !/^[\w.-]+$/.test(id)) return null;
    const r = shell(`corepack pnpm -s gpu:log ${id}`);
    return r.code === 0 ? r.out : null;
  } catch {
    return null;
  }
}

/** Start (ms) of the pending PC gate job from the pc-gate status file; null when unknown. */
function realPcJobStartMs(): number | null {
  try {
    const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
    const st = JSON.parse(readFileSync(`${common}/tte-gate/pc-gate-status.json`, 'utf8')) as { runningSince?: number | null; pendingSince?: number | null };
    return st.runningSince ?? st.pendingSince ?? null;
  } catch {
    return null;
  }
}

/** Stored pc-gate status and main sha for the FREEZE line; nulls on any failure. */
function realGateFreeze(): { status: FreezeInput | null; mainSha: string | null } {
  try {
    const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
    const status = JSON.parse(readFileSync(`${common}/tte-gate/pc-gate-status.json`, 'utf8')) as FreezeInput;
    return { status, mainSha: shell('git rev-parse main').out.trim() || null };
  } catch {
    return { status: null, mainSha: null };
  }
}

/** Newest `.scratch/resubmit.log` across this repo's worktrees (by mtime), or null when none exists. */
function realResubmitLog(): string | null {
  const root = shell('git rev-parse --show-toplevel').out.trim();
  const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
  const base = common.endsWith('/.git') ? common.slice(0, -5) : root;
  const out = shell(`ls -t '${base}'/.claude/worktrees/*/.scratch/resubmit.log 2>/dev/null | head -n 1`).out.trim();
  return out === '' ? null : readFileSync(out, 'utf8');
}

/** Porcelain status of ideas/ in the main checkout (parent of the common git dir), not this worktree; empty on any failure. */
function realStrayIdeas(): string {
  const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
  if (!common.endsWith('/.git')) return '';
  return shell(`git -C '${common.slice(0, -5)}' status --porcelain -- ideas/`).out;
}

function realBuilderGates(): string | null {
  const common = shell('git rev-parse --path-format=absolute --git-common-dir').out.trim();
  return common.endsWith('/.git') ? builderGatesLine(collectBuilderLogs(`${common.slice(0, -5)}/.claude/worktrees`)) : null;
}

function realMerges(): MergeCount {
  const stamp = '.scratch/coord-tick-last-sha';
  const head = shell('git rev-parse main').out.trim();
  let n: MergeCount = 0;
  if (existsSync(stamp)) n = countMerges(shell, readFileSync(stamp, 'utf8').trim());
  mkdirSync('.scratch', { recursive: true });
  writeFileSync(stamp, head + '\n');
  return n;
}

/** The slow steps tick() runs first, in its order; each streams one progress line to stderr (stdout keeps the summary) and has its own limit, all capped by a 600 s total (coord-tick-stream.ts). */
export const STREAMED: StreamStep[] = [
  { name: 'disk', cmd: STEPS.disk },
  { name: 'probe', cmd: STEPS.probe },
  { name: 'gate', cmd: STEPS.gate, timeoutMs: 240000 },
  { name: 'show', cmd: STEPS.show },
  { name: 'ledger', cmd: STEPS.ledger },
  { name: 'diagnose', cmd: STEPS.diagnose, timeoutMs: 120000 },
  { name: 'slo', timeoutMs: 90000, cmd: (got) => `${STEPS.slo} ${String(got.get('diagnose')?.code ?? 1)}` },
  { name: 'next', cmd: STEPS.next, timeoutMs: 120000 },
  { name: 'install', cmd: STEPS.install },
];

async function main(): Promise<void> {
  let run: Runner = shell;
  if ((loadavg()[0] ?? 0) < HIGH_LOAD) {
    const cached = await streamSteps(STREAMED, runAsync, (l) => { console.error(l); });
    run = (cmd) => cached.get(cmd) ?? shell(cmd);
  }
  const lines = tick({ run, load1: () => loadavg()[0] ?? 0, topProcesses: topProcessesLine, mergesSinceLastTick: realMerges, agentBranches: collectAgentBranches, liveClaims: () => shell(LOCKS_CMD).out, shadowReport: () => reportFile(defaultShadowPath()), pcJobLog: realPcJobLog, pcJobStartMs: realPcJobStartMs, strayIdeas: realStrayIdeas, builderGates: () => shell('corepack pnpm exec tsx tools/ci/builder-gate-collect.ts').out, gateFreeze: realGateFreeze, resubmitLog: realResubmitLog, builderGatesLine: realBuilderGates });
  for (const line of lines) console.log(line);
  if (lines.some((l) => l.startsWith('pool STARVED'))) process.exitCode = STARVED_EXIT;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) void main();
