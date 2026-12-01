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
import { LANE_STATE_FILE, type LaneState } from './pc-probe-queue';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { foldRuns, readRuns } from './run-ledger';
import { applyAcks, drillFinding, evaluate, exitCodeFor, type Ack, type Finding, type MainCommit, type SloFacts, type SloTable } from './slo-logic';

export const STATUS_FILE = 'slo-status.json';
export const ACKS_FILE = 'slo-acks.json';
const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));

const readJson = <T>(p: string): T | undefined => {
  try { return JSON.parse(readFileSync(p, 'utf8')) as T; } catch { return undefined; }
};
const writeAtomic = (p: string, text: string): void => {
  mkdirSync(dirname(p), { recursive: true });
  const tmp = `${p}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, p);
};
const git = (repo: string, args: string[]): string => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

export const loadTable = (): SloTable => JSON.parse(readFileSync(join(TOOLS_DIR, 'slo.json'), 'utf8')) as SloTable;

function mainLog(repo: string): MainCommit[] {
  try {
    return git(repo, ['log', '--first-parent', '--format=%H %ct', '-n', '600', 'main']).split('\n').flatMap((l) => {
      const [sha, ct] = l.split(' ');
      return sha && ct ? [{ sha, ms: Number(ct) * 1000 }] : [];
    });
  } catch { return []; }
}

function diagnoseExit(repo: string, argv: readonly string[]): number | undefined {
  const i = argv.indexOf('--diagnose-exit');
  if (i >= 0) return Number(argv[i + 1]);
  const bin = join(repo, 'node_modules', '.bin', 'tsx');
  if (!existsSync(bin)) return undefined;
  const r = spawnSync(bin, [join(TOOLS_DIR, 'nightly-diagnose.ts')], { cwd: repo, stdio: 'ignore', timeout: 60_000 });
  return r.status ?? undefined;
}

function laneFacts(dir: string): SloFacts['lanes'] {
  const st = readJson<LaneState>(join(dir, LANE_STATE_FILE));
  if (!st) return undefined;
  return { stuck: Object.entries(st.lanes).map(([lane, v]) => ({ lane, sinceMs: v.sinceMs, reason: v.reason })), gatePlaceSinceMs: st.gate?.sinceMs };
}

function collectFacts(repo: string, dir: string, common: string, argv: readonly string[], now: Date): SloFacts {
  const norm = (v: string): string => (v === 'ok' ? 'pass' : v);
  const fromRuns = foldRuns(readRuns(dir)).flatMap((r) =>
    r.kind === 'gate' && r.lane === 'commit' && r.endedAt && r.verdict ? [{ sha: r.sha, endedMs: Date.parse(r.endedAt), verdict: norm(r.verdict) }] : []);
  const fromLedger = readLedger(ledgerPath(common)).flatMap((r) =>
    r.kind === 'gate' && r.finishedAt ? [{ sha: r.sha, endedMs: Date.parse(r.finishedAt), verdict: norm(r.verdict) }] : []);
  const verdicts = [...fromRuns, ...fromLedger];
  const ns = readJson<{ state?: string; startedAt?: string }>(join(dir, 'nightly-status.json'));
  let held: number | undefined;
  try {
    const h = lockHolder({ root: lockRootFor(common) }, MERGE_LOCK);
    if (h && pidAlive(h.pid)) held = now.getTime() - h.startedAt;
  } catch { /* unreadable lock = free */ }
  return {
    nowMs: now.getTime(),
    localOffsetMin: osOffsetMin(osLocalMinutes(), now),
    mainLog: mainLog(repo),
    verdicts,
    nightly: ns?.state && ns.startedAt ? { state: ns.state, startedMs: Date.parse(ns.startedAt) } : undefined,
    diagnoseExit: diagnoseExit(repo, argv),
    mergeLockHeldMs: held,
    lanes: laneFacts(dir),
  };
}

export function main(argv: readonly string[], repo: string = process.cwd(), now: Date = new Date()): number {
  const common = resolve(repo, git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']));
  const dir = join(common, 'tte-gate');
  const acks = readJson<Record<string, Ack>>(join(dir, ACKS_FILE)) ?? {};
  const table = loadTable();
  const drill = argv.includes('--drill');
  const raw: Finding[] = drill ? [drillFinding()] : evaluate(collectFacts(repo, dir, common, argv, now), table);

  const a = argv.indexOf('--ack');
  if (a >= 0) {
    const stage = argv[a + 1];
    const note = argv[a + 2];
    const f = raw.find((x) => x.stage === stage);
    if (!stage || !note) { console.error('usage: slo:check --ack <stage> "<what you did>"'); return 2; }
    if (!f) { console.error(`slo:check: no stage "${stage}"`); return 2; }
    acks[stage] = { missed: f.missed, note, at: now.toISOString() };
    writeAtomic(join(dir, ACKS_FILE), `${JSON.stringify(acks, null, 2)}\n`);
  }
  const findings = applyAcks(raw, acks);
  const status = { at: now.toISOString(), findings };
  writeAtomic(join(dir, STATUS_FILE), `${JSON.stringify(status, null, 2)}\n`);
  if (argv.includes('--json')) console.log(JSON.stringify(status, null, 2));
  else for (const f of findings.filter((x) => x.level !== 'ok')) console.log(`SLO ${f.level.toUpperCase()} ${f.stage} x${String(f.missed)}${f.acked ? ' (acked)' : ''}: ${f.cause}; next: ${f.next}`);
  return exitCodeFor(findings);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
