/**
 * `pnpm slo:check`: evaluates tools/ci/slo.json against the existing state files and writes `<git common dir>/tte-gate/slo-status.json`
 * ({at, findings[{stage, missed, level, cause, next, acked}]}). Exit 0 ok, 30 warn, 31 breach, 32 escalate (unacked findings only).
 * `--ack <stage> "<what you did>"` stores an ack at the current missed count (a higher count un-acks); `--drill` writes a fake breach;
 * `--json` prints the status; `--diagnose-exit N` overrides the `nightly:diagnose` probe (tests, drills).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pidAlive } from './browser-slot';
import { lockHolder } from './gate-locks';
import { lockRootFor, MERGE_LOCK } from './merge-queue-pure';
import { ledgerPath, readLedger } from './pc-run-ledger';
import { mainCheckoutOf } from './pc-checks-status';
import { LANE_STATE_FILE, type LaneState } from './pc-probe-queue';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { ledgerVerdicts, normVerdict, tryReadMainLog } from './gate-miss';
import { ASLEEP_GAP_MS } from './detect-tick';
import { foldRuns, readRuns, runsPath } from './run-ledger';
import { lastCleanRun } from './nightly-push-history';
import { tierOf } from './nightly-status';
import { aheadFinding } from './slo-ahead';
import { applyAcks, drillFinding, evaluate, exitCodeFor, type Ack, type DeployFacts, type DeployRun, type Finding, type SloFacts, type SloTable } from './slo-logic';

export const STATUS_FILE = 'slo-status.json';
export const ACKS_FILE = 'slo-acks.json';
const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));

/** Reads JSON; a file that exists and does not parse is recorded in `bad` (a missing file stays quiet). */
const readJsonChecked = <T>(p: string, bad: string[]): T | undefined => {
  if (!existsSync(p)) return undefined;
  try { return JSON.parse(readFileSync(p, 'utf8')) as T; } catch { bad.push(p.split('/').slice(-2).join('/')); return undefined; }
};
const readLines = (p: string): string[] => {
  try { return readFileSync(p, 'utf8').split('\n').filter(Boolean); } catch { return []; }
};
/** Records every unparsable NON-final line of a JSONL file in `bad` as `<file> line N`; a torn final line (an append in flight) is normal and ignored. */
export function checkJsonl(p: string, bad: string[]): void {
  if (!existsSync(p)) return;
  let lines: string[];
  try { lines = readFileSync(p, 'utf8').split('\n'); } catch { return; }
  while (lines.length > 0 && !(lines[lines.length - 1] ?? '').trim()) lines.pop();
  lines.forEach((l, i) => {
    if (i === lines.length - 1 || !l.trim()) return;
    try { JSON.parse(l); } catch { bad.push(`${p.split('/').pop() ?? p} line ${String(i + 1)}`); }
  });
}
const MISSING_HISTORY = 'nightly-history.jsonl missing';
const writeAtomic = (p: string, text: string): void => {
  mkdirSync(dirname(p), { recursive: true });
  const tmp = `${p}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, p);
};
const git = (repo: string, args: string[]): string => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/**
 * Launchd jobs `nightly:install --check` reports as not loaded or stale (`<label> not loaded|stale`); undefined when the probe cannot run
 * (unknown, never ok). Runs the MAIN checkout's script: installed plists name that checkout, so a worktree's copy reads every job stale. Injectable in `main` so tests never touch the real launchctl.
 */
export function launchdReds(repo: string): string[] | undefined {
  let main: string;
  try { main = mainCheckoutOf(repo); } catch { return undefined; }
  const bin = join(main, 'node_modules', '.bin', 'tsx');
  if (!existsSync(bin)) return undefined;
  const r = spawnSync(bin, [join(main, 'tools', 'ci', 'nightly-install.ts'), '--check'], { cwd: main, encoding: 'utf8', timeout: 60_000 });
  if (r.status !== 0 && r.status !== 3) return undefined;
  return parseLaunchdReds(r.stdout);
}

export const parseLaunchdReds = (out: string): string[] =>
  out.split('\n').flatMap((l) => { const m = /^RED nightly-install: (\S+ (?:not loaded|stale))$/.exec(l.trim()); return m?.[1] ? [m[1]] : []; });

/** Short: slo:check runs every 10 minutes and must not hang on the network. */
const GH_TIMEOUT_MS = 15_000;
export type Exec = (cmd: string, args: readonly string[], cwd: string, env: NodeJS.ProcessEnv, timeoutMs: number) => { status: number | null; stdout: string; error?: Error | undefined };
const spawnExec: Exec = (cmd, args, cwd, env, timeoutMs) => spawnSync(cmd, [...args], { cwd, env, encoding: 'utf8', timeout: timeoutMs });

/** Runs of `sha` from `gh run list --json`; undefined when the output is not the expected list. */
function parseDeployRuns(text: string, sha: string): DeployRun[] | undefined {
  let rows: unknown;
  try { rows = JSON.parse(text); } catch { return undefined; }
  if (!Array.isArray(rows)) return undefined;
  const out: DeployRun[] = [];
  for (const r of rows as (Record<string, unknown> | null)[]) {
    const { databaseId: id, headSha, status, conclusion, createdAt, startedAt } = r ?? {};
    const createdMs = Date.parse(String(createdAt));
    if (typeof id !== 'number' || typeof status !== 'string' || typeof conclusion !== 'string' || !Number.isFinite(createdMs)) return undefined;
    const startedMs = Date.parse(String(startedAt));
    if (headSha === sha) out.push({ id, status, conclusion, createdMs, startedMs: Number.isFinite(startedMs) ? startedMs : createdMs });
  }
  return out;
}

/** When the origin/main reflog says it got `sha` (a push writes the entry); undefined when unreadable. */
function pushTimeMs(repo: string, sha: string): number | undefined {
  try {
    const [at, selector] = git(repo, ['log', '-g', '-n', '1', '--date=unix', '--format=%H %gd', 'refs/remotes/origin/main', '--']).split(' ');
    const sec = /@\{(\d+)\}$/.exec(selector ?? '')?.[1];
    return at === sha && sec ? Number(sec) * 1000 : undefined;
  } catch { return undefined; }
}

/** One read of the ci.yml runs on main, kept to those of `sha`; `extra` narrows the listing. */
function listDeployRuns(repo: string, exec: Exec, sha: string, extra: readonly string[]): DeployRun[] | { unknown: string } {
  const { GITHUB_TOKEN: _stale, ...env } = process.env;
  const r = exec('gh', ['run', 'list', '--workflow', 'ci.yml', '--branch', 'main', ...extra, '--json', 'databaseId,headSha,status,conclusion,createdAt,startedAt'], repo, env, GH_TIMEOUT_MS);
  if (r.error || r.status !== 0) {
    const code = (r.error as NodeJS.ErrnoException | undefined)?.code;
    return { unknown: `gh run list ${code === 'ETIMEDOUT' ? 'timed out' : code === 'ENOENT' ? 'not found' : `failed, exit ${String(r.status)}`}` };
  }
  return parseDeployRuns(r.stdout, sha) ?? { unknown: 'gh run list output not understood' };
}

/**
 * The ci.yml runs on main for the commit on origin/main. Read-only: it lists runs and nothing else. GITHUB_TOKEN is stripped (a stale one
 * breaks gh). The `--commit` listing has come back empty for a commit that had a run, so "no run" is confirmed by an unfiltered listing.
 */
export function deployFacts(repo: string, exec: Exec = spawnExec): DeployFacts {
  let sha: string;
  try { sha = git(repo, ['rev-parse', '--verify', 'refs/remotes/origin/main']); } catch { return { unknown: 'origin/main cannot be read' }; }
  let runs = listDeployRuns(repo, exec, sha, ['--commit', sha, '--limit', '20']);
  if (Array.isArray(runs) && runs.length === 0) runs = listDeployRuns(repo, exec, sha, ['--limit', '50']);
  return Array.isArray(runs) ? { sha, runs, pushedMs: pushTimeMs(repo, sha) } : runs;
}

export const loadTable = (): SloTable => JSON.parse(readFileSync(join(TOOLS_DIR, 'slo.json'), 'utf8')) as SloTable;

function diagnoseExit(repo: string, argv: readonly string[]): number {
  const i = argv.indexOf('--diagnose-exit');
  if (i >= 0) {
    const v = argv[i + 1] ?? '';
    return /^\d{1,3}$/.test(v) && Number(v) <= 255 ? Number(v) : 22; // missing or not a whole 0..255: unknown (22), never ok
  }
  const bin = join(repo, 'node_modules', '.bin', 'tsx');
  if (!existsSync(bin)) return 22; // tsx missing: the probe cannot run, unknown (22), never ok
  const r = spawnSync(bin, [join(TOOLS_DIR, 'nightly-diagnose.ts')], { cwd: repo, stdio: 'ignore', timeout: 60_000 });
  return r.status ?? 22; // timeout, signal or spawn failure: unknown (22), never ok
}

/** Nights since origin/main last moved (>= 1); 1 when origin/main is unreadable. */
function unpushedNights(repo: string, now: Date): number {
  try {
    const ct = Number(git(repo, ['log', '-1', '--format=%ct', 'origin/main']));
    return Number.isFinite(ct) && ct > 0 ? Math.max(1, Math.floor((now.getTime() - ct * 1000) / 86_400_000)) : 1;
  } catch { return 1; }
}

/** Newest-first consecutive not-run endings of the full nightly e2e runs. */
function notRunStreak(runs: ReturnType<typeof foldRuns>): number {
  const ended = runs.filter((r) => r.kind === 'e2e' && r.lane === 'full' && r.endedAt && r.verdict)
    .sort((a, b) => Date.parse(b.endedAt ?? '') - Date.parse(a.endedAt ?? ''));
  const i = ended.findIndex((r) => r.verdict !== 'not-run');
  return i < 0 ? ended.length : i;
}

/** Finish time of the newest passing nightly in nightly-history.jsonl lines: pass or known-red-only, full or important tier (a rest run never counts). */
export function lastNightlyPassMs(lines: readonly string[]): number | undefined {
  const r = lastCleanRun(lines, '', (x) => tierOf(x) !== 'rest');
  const ms = r ? Date.parse(r.finishedAt) : NaN;
  return Number.isFinite(ms) ? ms : undefined;
}

function laneFacts(dir: string, bad: string[]): SloFacts['lanes'] {
  const st = readJsonChecked<LaneState>(join(dir, LANE_STATE_FILE), bad);
  if (!st) return undefined;
  return { stuck: Object.entries(st.lanes).map(([lane, v]) => ({ lane, sinceMs: v.sinceMs, reason: v.reason })), gatePlaceSinceMs: st.gate?.sinceMs };
}

/** Newest ISO run time in detect-runs.json; undefined when the file is missing, unreadable or empty. */
export function detectLastRunMs(dir: string, bad: string[] = []): number | undefined {
  const j = readJsonChecked<{ runs?: unknown }>(join(dir, 'detect-runs.json'), bad);
  const runs = Array.isArray(j?.runs) ? j.runs.filter((x): x is string => typeof x === 'string').map((x) => Date.parse(x)).filter(Number.isFinite) : [];
  return runs.length > 0 ? Math.max(...runs) : undefined;
}

/** True for a parseable startedAt; otherwise records the file in `bad` so no NaN reaches evaluate. */
function startedOk(startedAt: unknown, file: string, bad: string[]): boolean {
  if (typeof startedAt === 'string' && Number.isFinite(Date.parse(startedAt))) return true;
  bad.push(file);
  return false;
}

function collectFacts(repo: string, dir: string, common: string, argv: readonly string[], now: Date, bad: string[], osMinutes: number, deploy: (repo: string) => DeployFacts): SloFacts {
  checkJsonl(runsPath(dir), bad);
  checkJsonl(ledgerPath(common), bad);
  const histPath = join(dir, 'nightly-history.jsonl');
  if (existsSync(histPath)) checkJsonl(histPath, bad); else bad.push(MISSING_HISTORY);
  const folded = foldRuns(readRuns(dir));
  const fromRuns = folded.flatMap((r) =>
    r.kind === 'gate' && r.lane === 'commit' && r.endedAt && r.verdict ? [{ sha: r.sha, endedMs: Date.parse(r.endedAt), verdict: normVerdict(r.verdict) }] : []);
  const fromLedger = ledgerVerdicts(readLedger(ledgerPath(common)));
  const verdicts = [...fromRuns, ...fromLedger];
  const ns = readJsonChecked<{ state?: string; startedAt?: string }>(join(dir, 'nightly-status.json'), bad);
  const rs = readJsonChecked<{ state?: string; startedAt?: string; reason?: string; rawId?: string }>(join(dir, 'rest', 'nightly-status.json'), bad);
  let held: number | undefined;
  try {
    const h = lockHolder({ root: lockRootFor(common) }, MERGE_LOCK);
    if (h && pidAlive(h.pid)) held = now.getTime() - h.startedAt;
  } catch { bad.push('merge lock'); }
  const mainLog = tryReadMainLog(repo);
  if (!mainLog) bad.push('git log main');
  const dx = diagnoseExit(repo, argv);
  return {
    nowMs: now.getTime(),
    localOffsetMin: osOffsetMin(osMinutes, now),
    mainLog: mainLog ?? [],
    verdicts,
    nightly: ns?.state && ns.startedAt && startedOk(ns.startedAt, 'tte-gate/nightly-status.json', bad) ? { state: ns.state, startedMs: Date.parse(ns.startedAt) } : undefined,
    rest: rs?.state && rs.startedAt && startedOk(rs.startedAt, 'rest/nightly-status.json', bad) ? { state: rs.state, startedMs: Date.parse(rs.startedAt), ...(rs.reason ? { reason: rs.reason } : {}), ...(rs.rawId ? { rawId: rs.rawId } : {}) } : undefined,
    nightlyNotRunStreak: notRunStreak(folded),
    lastNightlyPassMs: lastNightlyPassMs(readLines(join(dir, 'nightly-history.jsonl'))),
    diagnoseExit: dx,
    unpushedNights: dx === 20 || dx === 21 ? unpushedNights(repo, now) : undefined,
    mergeLockHeldMs: held,
    lanes: laneFacts(dir, bad),
    detect: { lastRunMs: detectLastRunMs(dir, bad), maxAgeMs: ASLEEP_GAP_MS },
    deploy: deploy(repo),
  };
}

/** `osMinutes` (OS local minutes since midnight) is injectable so a fixed `now` does not mix with the real wall clock; so are `launchd` (the unloaded/stale job reader) and `deploy` (the gh reader). */
function run(argv: readonly string[], repo: string, now: Date, osMinutes: number, launchd: (repo: string) => string[] | undefined, deploy: (repo: string) => DeployFacts): number {
  const common = resolve(repo, git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']));
  const dir = join(common, 'tte-gate');
  const bad: string[] = [];
  const acks = readJsonChecked<Record<string, Ack>>(join(dir, ACKS_FILE), bad) ?? {};
  const table = loadTable();
  const drill = argv.includes('--drill');
  const raw: Finding[] = drill ? [drillFinding()] : evaluate(collectFacts(repo, dir, common, argv, now, bad, osMinutes, deploy), table);
  for (const file of bad) console.error(file === MISSING_HISTORY ? `slo:check: ${file} (nightly never recorded)` : `slo:check: unreadable input ${file}`);
  for (const file of bad) {
    const missing = file === MISSING_HISTORY;
    raw.push({ stage: 'slo-inputs', missed: 1, level: 'warn', cause: `slo-inputs: ${file}${missing ? ' (nightly never recorded)' : ' unreadable'}`, next: missing ? 'run the nightly collect, then rerun pnpm slo:check' : `inspect or remove ${file}, then rerun pnpm slo:check`, acked: false });
  }

  if (!drill) {
    try {
      const f = aheadFinding(Number.parseInt(git(repo, ['rev-list', '--count', 'origin/main..main']), 10));
      if (f) raw.push(f);
    } catch { /* no origin/main in this checkout: nothing to compare */ }
  }

  const reds = drill ? [] : launchd(repo);
  if (!reds) raw.push({ stage: 'launchd', missed: 1, level: 'warn', cause: 'launchd: job state unknown (nightly:install --check could not run)', next: 'run pnpm nightly:install --check', acked: false });
  else if (reds.length > 0) raw.push({ stage: 'launchd', missed: reds.length, level: 'warn', cause: `launchd: ${reds.join(', ')}`, next: 'run pnpm nightly:install, then pnpm slo:check', acked: false });

  let originSha: string | undefined;
  try { originSha = git(repo, ['rev-parse', 'origin/main']).trim(); } catch { /* no origin/main */ }
  const a = argv.indexOf('--ack');
  if (a >= 0) {
    const stage = argv[a + 1];
    const note = argv[a + 2];
    const f = raw.find((x) => x.stage === stage);
    if (stage?.startsWith('--') || note?.startsWith('--')) { console.error('usage: slo:check --ack <stage> "<what you did>" (a flag is not a stage or note)'); return 2; }
    if (!stage || !note) { console.error('usage: slo:check --ack <stage> "<what you did>"'); return 2; }
    if (!f) { console.error(`slo:check: no stage "${stage}"`); return 2; }
    acks[stage] = { missed: f.missed, note, at: now.toISOString(), ...((stage === 'ahead' || stage === 'deploy') && originSha ? { origin: originSha } : {}) };
    writeAtomic(join(dir, ACKS_FILE), `${JSON.stringify(acks, null, 2)}\n`);
  }
  const findings = applyAcks(raw, acks, originSha);
  const status = { at: now.toISOString(), findings };
  writeAtomic(join(dir, STATUS_FILE), `${JSON.stringify(status, null, 2)}\n`);
  if (argv.includes('--json')) console.log(JSON.stringify(status, null, 2));
  else for (const f of findings.filter((x) => x.level !== 'ok')) console.log(`SLO ${f.level.toUpperCase()} ${f.stage} x${String(f.missed)}${f.acked ? ' (acked)' : ''}: ${f.cause}; next: ${f.next}`);
  return exitCodeFor(findings);
}

/** Runs the check and prints `slo-check exit N` as the LAST stdout line (a pipe through tail hides the code in zsh); `--json` stays pure JSON. */
export function main(argv: readonly string[], repo: string = process.cwd(), now: Date = new Date(), osMinutes: number = osLocalMinutes(), launchd: (repo: string) => string[] | undefined = launchdReds, deploy: (repo: string) => DeployFacts = deployFacts): number {
  const code = run(argv, repo, now, osMinutes, launchd, deploy);
  if (!argv.includes('--json')) console.log(`slo-check exit ${String(code)}`);
  return code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
