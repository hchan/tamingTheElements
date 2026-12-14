/**
 * 05:00 launchd slot for the missed-push check (MISSED_PUSH_CHECK_HOUR = 5): runs `pnpm nightly:diagnose`. Exit codes of nightly:diagnose:
 * 0 nothing to do, 20 a builder brief is needed (a red), 21 the night is already marked, 22 unavailable (git failed; logged, never fine). On 20 and 21 the slot does not stop at a brief: it starts
 * the fix loop itself (`nightly-fix.ts run`: fix, merge, re-run the same specs and gate on the merged tree, PC only via the router, until
 * green, the 07:00 hard stop, no progress or the spend cap; those stops live in nightly-fix-*.ts). When the loop ends without a push, one notify
 * line (file:line and test names from the fix status, log path) is appended and tte-gate/nightly-diagnose-status.json is written for the
 * morning tick. The log is `$TTE_GATE_NOTIFY_FILE` when set, else `$HOME/claudetmp/nightly-diagnose.log`. No host, URL or key is written.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gitCommonDirOrExit } from './git-common-dir';
import { lockPath, readFixStatus } from './nightly-fix-state';
import { lockDead, parseLockPid } from './nightly-lock';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { notifyFile as alarmFile } from './pc-gate-notify';
import type { FixStatus } from './nightly-fix-logic-types';
import { nightlyReason } from './nightly-fix-prep';
import { readStatus } from './nightly-e2e';
import type { NightlyStatus } from './nightly-status';

export const DIAGNOSE_BRIEF_NEEDED = 20;
export const DIAGNOSE_ALREADY_MARKED = 21;
export const DIAGNOSE_UNAVAILABLE = 22;
/** How long the 05:00 slot waits for a still-running full run before leaving it pending (leaves about an hour of the 07:00 window for the fix loop). */
export const COLLECT_WAIT_MS = 60 * 60_000;
export const DIAGNOSE_STATUS_FILE = 'nightly-diagnose-status.json';

export function notifyFile(env: Readonly<Record<string, string | undefined>>, home: string): string {
  const f = env['TTE_GATE_NOTIFY_FILE'];
  return f !== undefined && f !== '' ? f : join(home, 'claudetmp', 'nightly-diagnose.log');
}

export function diagnoseLine(code: number | null, at: string): string {
  const what =
    code === 0
      ? 'ok: pushed or nothing to diagnose'
      : code === DIAGNOSE_BRIEF_NEEDED
        ? 'NEEDS BUILDER BRIEF: night not pushed'
        : code === DIAGNOSE_ALREADY_MARKED
          ? 'night already marked, no new brief'
          : code === 22
            ? 'UNAVAILABLE (git failed, night state unknown, not fine)'
            : `diagnose failed or unavailable (exit ${String(code)})`;
  return `${at} nightly:diagnose 05:00 ${what}`;
}

export interface SlotDeps {
  readonly now: () => Date;
  readonly diagnose: () => number | null;
  /** Runs the fix loop (nightly-fix.ts run) and returns its exit code. */
  readonly fix: () => number | null;
  readonly readFix: () => FixStatus | undefined;
  /** The collected nightly e2e status (optional: absent = always run the fix loop). A not-run or pending night has no reds to fix. */
  readonly readNightly?: () => (Pick<NightlyStatus, 'state' | 'reason' | 'unrecorded'> & { readonly rawId?: string }) | undefined;
  /** Attaches to the still-running full run (`nightly:collect`, bounded) and writes the status; never submits a job. Absent = no collect attempt. */
  readonly collect?: () => void;
  /** True while the 02:00 collect-and-fix job still holds the nightly-fix lock (it is attached to the run itself). */
  readonly lockHeld?: () => boolean;
  readonly notify: (line: string) => void;
  /** Loud alarm line to the pc-gate notify log the coordinator monitors (optional: absent = none). Written on exit 22 (night state unknown). */
  readonly alarm?: (line: string) => void;
  readonly mark: (status: Readonly<Record<string, unknown>>) => void;
  readonly fixLog: string;
  /** Attempts the slot's push (tools/ci/push-slot.ts); absent = no push attempt. Never called when diagnose exits 22. */
  readonly pushSlot?: (slot: '05') => Promise<number>;
}

/** The red lines of a fix status: test file and title (file:line when the title carries it) plus the first blockers, for the notify line. */
export function stopSummary(s: FixStatus | undefined, fixLog: string, fixExit: number | null = null): string {
  if (!s) return `fix loop did not start (already handled / lock held); fix exit ${String(fixExit)}; log ${fixLog}`;
  const bad = s.results.filter((r) => r.outcome !== 'fixed').map((r) => `${r.file} "${r.title}" (${r.outcome}: ${r.reason.slice(0, 120)})`);
  const why = s.blockers.slice(0, 2).join('; ');
  return `state ${s.state}; ${bad.length ? `unfixed: ${bad.join(', ')}; ` : ''}${why ? `blockers: ${why}; ` : ''}log ${fixLog}`;
}

const CLAUDE_BLOCKED_PREFIXES = ['claude blocked by managed settings', 'claude not authenticated'];

/** The first fix blocker saying claude could not start (status text only; the env file is never read), else undefined. */
export function claudeBlocker(blockers: readonly string[]): string | undefined {
  return blockers.find((b) => CLAUDE_BLOCKED_PREFIXES.some((p) => b.startsWith(p)));
}

export function claudeBlockedAlarm(at: string, blocker: string): string {
  return `${at} nightly RED stage=nightly-fix claude-blocked: ${blocker.replace(/\s+/g, ' ').trim().slice(0, 120)} OWNER DECISION (claude-env)`;
}

/** Returns the slot's exit code. Exits 20 and 21 start the fix loop; every other diagnose code only logs. */
export function runSlot(d: SlotDeps): number {
  const code = d.diagnose();
  const at = d.now().toISOString();
  d.notify(diagnoseLine(code, at));
  if (code === DIAGNOSE_UNAVAILABLE) {
    // State unknown: a silent check is red. Alarm loudly, record the slot status, and never run the fix loop (never push on unknown).
    d.alarm?.(`${at} nightly:diagnose 05:00 NIGHT STATE UNKNOWN: diagnose exit 22 (git failed); fix loop NOT run, nothing pushed; check by hand`);
    d.mark({ schema: 1, startedAt: at, finishedAt: at, diagnoseExit: code, fixExit: null, resolved: false, state: 'unknown', blockers: ['nightly:diagnose exit 22: night state unknown'] });
    return code;
  }
  // 21 = NOT PUSHED with the brief already launched (a tick ran --mark before 05:00): the slot still owns the fix loop, so it runs on 20 and 21.
  if (code !== DIAGNOSE_BRIEF_NEEDED && code !== DIAGNOSE_ALREADY_MARKED) return code ?? 1;
  const startedAt = at;
  let night = d.readNightly?.();
  if (night?.state === 'pending' && night.rawId) {
    // The full run was still executing at 02:00 (hard cap 7 h): collect it now when it has finished, and never submit a second run.
    if (d.lockHeld?.()) d.notify(`${at} nightly:diagnose 05:00 the 02:00 collect job is still attached to ${night.rawId}; not collecting twice`);
    else if (d.collect) {
      d.collect();
      night = d.readNightly?.() ?? night;
      d.notify(`${d.now().toISOString()} nightly:diagnose 05:00 collected ${night.rawId || 'the full run'}: nightly ${night.state}`);
    }
  }
  if (night && (night.state === 'not-run' || night.state === 'pending')) {
    // No full run happened: the fix loop would have nothing to classify, so skip it and say why instead of "fix loop ended without a status".
    const reason = nightlyReason(night, night.state === 'pending' && night.rawId ? `full run ${night.rawId} still executing on the PC; no second run submitted, job not cancelled` : '');
    d.notify(`${at} nightly:diagnose 05:00 NO VERDICT ${reason}`);
    d.mark({ schema: 1, startedAt, finishedAt: at, diagnoseExit: code, fixExit: null, resolved: false, state: 'no-verdict', blockers: [reason] });
    return 1;
  }
  const rc = d.fix();
  const fx = d.readFix();
  const finishedAt = d.now().toISOString();
  const fresh = fx !== undefined && fx.finishedAt >= startedAt;
  const done = fresh && (fx.pushed || (fx.pushedSha !== undefined && fx.pushedSha !== ''));
  d.mark({ schema: 1, startedAt, finishedAt, diagnoseExit: code, fixExit: rc, resolved: done, state: fresh ? fx.state : 'no-status', blockers: fresh ? fx.blockers : [] });
  const blocked = fresh ? claudeBlocker(fx.blockers) : undefined;
  if (blocked !== undefined) d.alarm?.(claudeBlockedAlarm(finishedAt, blocked));
  if (!done) d.notify(`${finishedAt} nightly:diagnose 05:00 FIX LOOP STOPPED, NOT GREEN: ${stopSummary(fresh ? fx : undefined, d.fixLog, rc)}`);
  else d.notify(`${finishedAt} nightly:diagnose 05:00 fix loop GREEN and pushed (${fx.pushedSha ?? fx.sha})`);
  return done ? 0 : stoppedLoopExit(rc);
}

/** runSlot, then always one push attempt for slot 05 in the same process (after the fix loop, so no overlap). Not on exit 22 (state unknown). A push error is reported and never changes the exit code. */
export async function runSlotAndPush(d: SlotDeps): Promise<number> {
  let diagnoseCode: number | null = null;
  const code = runSlot({ ...d, diagnose: () => (diagnoseCode = d.diagnose()) });
  if (diagnoseCode === DIAGNOSE_UNAVAILABLE || !d.pushSlot) return code;
  try {
    const rc = await d.pushSlot('05');
    d.notify(`${d.now().toISOString()} nightly:diagnose 05:00 push attempt exit ${String(rc)}`);
  } catch (e) {
    d.notify(`${d.now().toISOString()} nightly:diagnose 05:00 PUSH ATTEMPT FAILED: ${e instanceof Error ? e.message : String(e)}`);
  }
  return code;
}

/** A stopped loop never exits 0: a null (killed) or 0 fix exit becomes 1. */
export function stoppedLoopExit(fixExit: number | null): number {
  return fixExit === null || fixExit === 0 ? 1 : fixExit;
}

/** The StandardOutPath of a launchd plist (XML-unescaped); the fallback when the plist or key is absent. */
export function logPathFromPlist(plist: string | undefined, fallback: string): string {
  const m = plist === undefined ? null : /<key>StandardOutPath<\/key>\s*<string>([^<]*)<\/string>/.exec(plist);
  return m?.[1] ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : fallback;
}

function readText(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

export function main(): Promise<number> {
  const repo = resolve(import.meta.dirname, '../..');
  const home = homedir();
  const file = notifyFile(process.env, home);
  const common = gitCommonDirOrExit(repo);
  const statusDir = join(common, 'tte-gate');
  const fixLog = logPathFromPlist(readText(join(home, 'Library', 'LaunchAgents', 'dev.tte.nightly-diagnose.plist')), join(home, 'Library', 'Logs', 'dev.tte.nightly-diagnose.log'));
  return runSlotAndPush({
    now: () => new Date(),
    diagnose: () => spawnSync('corepack', ['pnpm', 'nightly:diagnose'], { cwd: repo, stdio: ['ignore', 'inherit', 'inherit'] }).status,
    fix: () => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-fix.ts', 'run', '--resume-night'], { cwd: repo, stdio: ['ignore', 'inherit', 'inherit'] }).status,
    readFix: () => readFixStatus(statusDir),
    readNightly: () => readStatus(statusDir),
    // Bounded wait (SIGKILL leaves the PC job alone: only the router's abort signal cancels). A killed collect writes nothing, so the status stays pending.
    collect: () => void spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-e2e.ts', 'collect'], { cwd: repo, stdio: ['ignore', 'inherit', 'inherit'], timeout: COLLECT_WAIT_MS, killSignal: 'SIGKILL' }),
    lockHeld: () => {
      const p = lockPath(statusDir);
      if (!existsSync(p)) return false;
      return !lockDead({ startedMs: statSync(p).mtimeMs, nowMs: Date.now(), pid: parseLockPid(readFileSync(p, 'utf8')), localOffsetMin: osOffsetMin(osLocalMinutes(), new Date()) });
    },
    notify: (line) => {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${line}\n`);
    },
    alarm: (line) => {
      const f = alarmFile(process.env);
      if (f === null) return;
      mkdirSync(dirname(f), { recursive: true });
      appendFileSync(f, `${line}\n`);
    },
    mark: (s) => {
      mkdirSync(statusDir, { recursive: true });
      writeFileSync(join(statusDir, DIAGNOSE_STATUS_FILE), `${JSON.stringify(s, null, 2)}\n`);
    },
    fixLog,
    // Lazy import of tools/ci/push-slot.ts (synchronous `main(['--slot', slot])`); the computed specifier keeps typecheck independent of that file.
    pushSlot: async (slot) => {
      const mod = (await import(/* @vite-ignore */ ['./push', 'slot'].join('-'))) as { main: (argv: readonly string[]) => number };
      return Promise.resolve(mod.main(['--slot', slot]));
    },
  });
}

if (process.argv[1]?.endsWith('nightly-diagnose-slot.ts')) void main().then((c) => process.exit(c));
