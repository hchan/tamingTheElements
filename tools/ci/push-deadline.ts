/**
 * Push deadline tick (owner 2026-12-14: origin/main must move every 24 h). LaunchAgent `dev.tte.push-deadline-tick` runs
 * `tsx tools/ci/push-deadline.ts tick` every 20 min. Each tick: `git fetch origin main`, read the age of origin/main (newest reflog
 * entry of refs/remotes/origin/main, fallback its commit time), pick the candidate S (the newest PC-green sha, as push-slot's slot 23),
 * and let the pure `decide` (push-deadline-logic.ts) choose: nothing, a re-verify of the new-red specs on S (subprocess
 * `red-reverify-run.ts [--deadline]`, exit 0 = evidence recorded), a push of S, or a RED alarm to the notify file.
 * The push is the one push-slot uses (`pushThroughPusher`, push-main lease; plain fast-forward, never forced, never another branch);
 * Pages is dispatched only when origin/main moved. Kill switch `.claude/push-deadline.off` is only READ here. Tests: tests/repo/push-deadline.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pidAlive } from './browser-slot';
import { defaultEvidencePath, explain as explainEvidence } from './evidence';
import { readEvidenceReclassified } from './evidence-reclassify';
import { gitCommonDirOrExit } from './git-common-dir';
import { fileAlarmWriter, type AlarmWriter } from './nightly-alarm';
import { readPcStatus } from './nightly-case-a';
import { lockPath } from './nightly-fix-state';
import { lockBody, lockDead, parseLockPid } from './nightly-lock';
import { dispatchPages, pushOutcomeBlocker, pushOutcomeOk, pushThroughPusher, type PushDeps } from './nightly-push';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { alarmDue, decide, type DeadlineDecision, type DeadlineInput } from './push-deadline-logic';
import { pickSlot23Sha } from './push-slot-pick';
import { deadlineStartMs } from './push-slot';

/** A tick lease older than this is taken as dead (the job timeout is 5400 s). */
export const LEASE_MAX_AGE_MS = 100 * 60_000;
/** Re-verify subprocess cap: a PC router run of the new-red specs. */
export const REVERIFY_TIMEOUT_MS = 80 * 60_000;

export interface DeadlineState { lastAlarmMs?: number; preRunSha?: string }

export interface DeadlineDeps {
  readonly push: PushDeps;
  readonly alarm: AlarmWriter;
  readonly killSwitch: () => boolean;
  readonly fixLockLive: () => boolean;
  /** Takes the tick lease; false when another live tick holds it. */
  readonly takeLease: () => boolean;
  readonly releaseLease: () => void;
  readonly readState: () => DeadlineState;
  readonly writeState: (s: DeadlineState) => void;
  /** Hours since origin/main last moved (fetched first), undefined when unknown. */
  readonly originAgeH: () => number | undefined;
  readonly mainAhead: () => boolean;
  /** The candidate S, or undefined. */
  readonly candidate: () => string | undefined;
  readonly explain: (sha: string) => readonly string[];
  /** Runs `red-reverify-run.ts [--deadline]` as a subprocess; true when it exited 0. */
  readonly reverify: (deadline: boolean) => boolean;
  readonly hourLocal: () => number;
}

const short = (s: string): string => s.slice(0, 7);

/** One tick. Returns 0 (the outcome is on stdout and, for a RED, in the notify file). */
export function tick(d: DeadlineDeps): number {
  const out = (s: string): void => d.push.out(`${s}\n`);
  if (d.killSwitch()) { out('push-deadline: off (.claude/push-deadline.off)'); return 0; }
  const fixLockLive = d.fixLockLive();
  const leaseHeld = fixLockLive ? false : !d.takeLease();
  try {
    const state = d.readState();
    const cand = fixLockLive || leaseHeld ? undefined : d.candidate();
    const facts = (extra: Partial<DeadlineInput> = {}): DeadlineInput => ({
      originAgeH: fixLockLive || leaseHeld ? 0 : d.originAgeH(), mainAhead: fixLockLive || leaseHeld ? true : d.mainAhead(), fixLockLive, tickLeaseHeld: leaseHeld, killSwitch: false,
      hourLocal: d.hourLocal(), haveCandidate: cand !== undefined, explainS: cand ? d.explain(cand) : [], preRunDone: cand !== undefined && state.preRunSha === cand, ...extra,
    });
    let dec: DeadlineDecision = decide(facts());
    if (dec.action === 'reverify') {
      const deadline = dec.deadline;
      if (!deadline && cand) d.writeState({ ...state, preRunSha: cand });
      out(`push-deadline: re-verify of the red specs on ${short(cand ?? '')}${deadline ? ' (deadline)' : ' (daytime pre-run)'}`);
      const ok = d.reverify(deadline);
      out(`push-deadline: re-verify ${ok ? 'recorded' : 'did not record evidence'}`);
      dec = decide(facts({ reverifyTriedThisTick: true }));
    }
    switch (dec.action) {
      case 'off': case 'quiet': case 'nothing': out(`push-deadline: ${dec.action}`); break;
      case 'skip': out(`push-deadline: skip: ${dec.reason}`); break;
      case 'reverify': out('push-deadline: nothing to push yet (pre-run did not record evidence)'); break;
      case 'alarm': {
        out(dec.message);
        if (alarmDue(state.lastAlarmMs, d.push.now().getTime())) { d.alarm(`${d.push.now().toISOString()} ${dec.message}`); d.writeState({ ...d.readState(), lastAlarmMs: d.push.now().getTime() }); }
        break;
      }
      case 'push': {
        const sha = cand as string;
        const res = pushThroughPusher(d.push, sha, deadlineStartMs(d.push.now().getTime()), 'push deadline');
        if (!pushOutcomeOk(res)) {
          const msg = `push-deadline RED: push of ${short(sha)} failed: ${pushOutcomeBlocker(res)}`;
          out(msg);
          if (alarmDue(state.lastAlarmMs, d.push.now().getTime())) { d.alarm(`${d.push.now().toISOString()} ${msg}`); d.writeState({ ...d.readState(), lastAlarmMs: d.push.now().getTime() }); }
          break;
        }
        if (res.kind === 'pushed') dispatchPages(d.push);
        const msg = `push-deadline GREEN: pushed ${short(sha)} (${res.kind})`;
        out(msg);
        d.alarm(`${d.push.now().toISOString()} ${msg}`);
        break;
      }
    }
  } finally {
    if (!leaseHeld && !fixLockLive) d.releaseLease();
  }
  return 0;
}

// ---- real wiring ----

const USAGE = 'usage: push-deadline.ts tick';

/** Pure arg check: exactly `tick`, a leading bare `--` dropped. Returns the usage text on anything else. */
export function deadlineArgsError(argv: readonly string[]): string | undefined {
  const a = argv[0] === '--' ? argv.slice(1) : argv;
  return a.length === 1 && a[0] === 'tick' ? undefined : USAGE;
}

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const argErr = deadlineArgsError(argv);
  if (argErr !== undefined) { process.stderr.write(`${argErr}\n`); return 2; }
  const repo = resolve(import.meta.dirname, '../..');
  const common = gitCommonDirOrExit(repo);
  const statusDir = join(common, 'tte-gate');
  mkdirSync(statusDir, { recursive: true });
  const push: PushDeps = {
    env: process.env, repo, statusDir, now: () => new Date(), out: (s) => void process.stdout.write(s),
    run: (cmd, args, cwd, env, timeout) => {
      const r = spawnSync(cmd, [...args], { cwd, env: { ...env } as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...(timeout ? { timeout, killSignal: 'SIGKILL' as const } : {}) });
      return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    },
  };
  const git = (...a: string[]): { code: number; stdout: string } => push.run('git', a, repo, process.env);
  const lease = join(statusDir, 'push-deadline-tick.lock');
  const statePath = join(statusDir, 'push-deadline-state.json');
  const deps: DeadlineDeps = {
    push,
    alarm: fileAlarmWriter(process.env),
    killSwitch: () => existsSync(join(repo, '.claude', 'push-deadline.off')),
    fixLockLive: () => {
      const l = lockPath(statusDir);
      if (!existsSync(l)) return false;
      return !lockDead({ startedMs: statSync(l).mtimeMs, nowMs: Date.now(), pid: parseLockPid(readFileSync(l, 'utf8')), localOffsetMin: osOffsetMin(osLocalMinutes(), new Date()) });
    },
    takeLease: () => {
      if (existsSync(lease)) {
        const pid = parseLockPid(readFileSync(lease, 'utf8'));
        if (Date.now() - statSync(lease).mtimeMs < LEASE_MAX_AGE_MS && pid !== undefined && pidAlive(pid)) return false;
      }
      writeFileSync(lease, lockBody(new Date(), process.pid));
      return true;
    },
    releaseLease: () => rmSync(lease, { force: true }),
    readState: () => {
      try { return JSON.parse(readFileSync(statePath, 'utf8')) as DeadlineState; } catch { return {}; }
    },
    writeState: (s) => writeFileSync(statePath, `${JSON.stringify(s)}\n`),
    originAgeH: () => {
      git('fetch', 'origin', 'main');
      const ref = 'refs/remotes/origin/main';
      const m = /@\{(\d+)\}/.exec(git('log', '-g', '-1', '--date=unix', '--format=%gd', ref).stdout.trim());
      const ct = Number(git('show', '-s', '--format=%ct', ref).stdout.trim());
      const sec = m?.[1] ? Number(m[1]) : ct;
      return Number.isFinite(sec) && sec > 0 ? Math.max(0, (Date.now() / 1000 - sec) / 3600) : undefined;
    },
    mainAhead: () => Number(git('rev-list', '--count', 'origin/main..main').stdout.trim()) > 0,
    candidate: () => {
      const pc = readPcStatus(statusDir);
      const g = pc?.lastGreenSha ?? null;
      const ct = g ? Date.parse(git('show', '-s', '--format=%cI', g).stdout.trim()) : NaN;
      const pick = pickSlot23Sha({
        pre: undefined, pcState: pc?.state ?? null, pcSha: pc?.sha ?? null, pcLastGreen: g, pcGreenFinishedAt: Number.isNaN(ct) ? undefined : ct, now: Date.now(),
        isAncestor: (a, b) => git('merge-base', '--is-ancestor', a, b).code === 0, originSha: 'origin/main',
      });
      return 'sha' in pick ? pick.sha : undefined;
    },
    explain: (sha) => {
      const tree = git('rev-parse', `${sha}^{tree}`).stdout.trim();
      return explainEvidence({ sha, tree }, readEvidenceReclassified(defaultEvidencePath(common), repo));
    },
    // Subprocess only: red-reverify-run.ts is owned by another work package; exit 0 = evidence recorded.
    reverify: (deadline) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/red-reverify-run.ts', ...(deadline ? ['--deadline'] : [])], { cwd: repo, stdio: 'inherit', timeout: REVERIFY_TIMEOUT_MS, killSignal: 'SIGKILL' }).status === 0,
    hourLocal: () => { const n = new Date(); return n.getHours() + n.getMinutes() / 60; },
  };
  return tick(deps);
}

if (process.argv[1]?.endsWith('push-deadline.ts')) process.exit(main());
