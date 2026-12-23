/**
 * Install or remove the launchd LaunchAgents of the nightly e2e (submit 23:00 with --tier important; weekly rest tier Sunday 10:00; 02:00 collect with retries until 04:30, then the fix and full re-run cycles via nightly-fix.ts collect-and-fix; 09:00 read-only report). Paths (repo, corepack, PATH,
 * HOME) are filled into tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl here, at install time; nothing machine-specific is committed.
 * `pnpm nightly:install --check` is read-only: it prints `RED nightly-install: <label> not loaded|stale` per job (stale = installed plist differs from the rendered template) and exits 3 if any (2 = corepack not found, 1 = bootstrap failed). `pnpm nightly:install [--dry-run] [--uninstall] [--with-flake] [--with-metrics] [--mq-runner-only]`. launchd runs a missed calendar job once on wake.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export interface Job {
  readonly label: string;
  readonly script: string;
  readonly subcommand: 'submit' | 'submit-retry' | 'collect' | 'collect-and-fix' | 'report' | 'run' | 'sample' | 'tick' | 'watch' | 'diagnose' | 'push-slot';
  readonly hour: number;
  readonly minute: number;
  /** Extra CLI arguments after the subcommand (rendered as ProgramArguments strings). */
  readonly args?: readonly string[];
  /** launchd Weekday (0 = Sunday); omitted = every day. */
  readonly weekday?: number;
}
/** Default install set. The 05:00 diagnose slot is deliberately NOT opt-in (decided 2026-11-30): it is the second pusher (runs the fix loop before the 07:00 stop) and coordinator-loop rules 1, 7 and 8 depend on it; a machine that must not run it removes it with `--uninstall`. */
export const JOBS: readonly Job[] = [
  { label: 'dev.tte.nightly-e2e-submit', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit', hour: 23, minute: 0, args: ['--tier', 'important'] },
  { label: 'dev.tte.nightly-e2e-collect', script: 'tools/ci/nightly-fix.ts', subcommand: 'collect-and-fix', hour: 2, minute: 0 },
  { label: 'dev.tte.nightly-diagnose', script: 'tools/ci/nightly-diagnose-slot.ts', subcommand: 'diagnose', hour: 5, minute: 0 },
  { label: 'dev.tte.nightly-e2e-report', script: 'tools/ci/nightly-fix.ts', subcommand: 'report', hour: 9, minute: 0 },
];

/** Weekly run of the rest tier (owner 2026-12-01: nightly = important tier, about 3200 s; rest, about 4500 s, weekly). Sunday 10:00, not 03:00: 03:00 sits inside the 02:00 collect retry window (until 04:30) and 05:00 is the diagnose slot, and both read the one nightly status file; 10:00 follows the 09:00 report and is outside the 22:30-07:00 PC lane reserved for the nightly. Not in JOBS (which pins the nightly slots). */
export const WEEKLY_REST_JOB: Job = { label: 'dev.tte.nightly-e2e-weekly-rest', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit', hour: 10, minute: 0, weekday: 0, args: ['--tier', 'rest'] };

/** Second and third weekly rest shards (idea weekly-rest-shards-same-week-1223): Monday and Tuesday 10:00, so all `--shard=k/3` parts run inside one week. The rotation state makes each submit take the next shard. Their 11:30 retries are WEEKLY_REST_EXTRA_RETRY_JOBS. */
export const WEEKLY_REST_EXTRA_JOBS: readonly Job[] = [1, 2].map((weekday) => ({ label: `dev.tte.nightly-e2e-weekly-rest-d${String(weekday)}`, script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit', hour: 10, minute: 0, weekday, args: ['--tier', 'rest'] }));
/** Collects of the extra rest shards, 14:00 the same day. */
export const WEEKLY_REST_EXTRA_COLLECT_JOBS: readonly Job[] = [1, 2].map((weekday) => ({ label: `dev.tte.nightly-e2e-weekly-rest-collect-d${String(weekday)}`, script: 'tools/ci/nightly-e2e.ts', subcommand: 'collect', hour: 14, minute: 0, weekday, args: ['--tier', 'rest'] }));

/** Collect of the weekly rest run, 4 h after its 10:00 submit (about 4500 s of e2e plus queue time; nightly-rest.ts). Collects into the rest status dir, files unrecorded reds as notices, never touches the nightly status or the push. An uncollected run shows as an SLO `rest` miss. */
export const WEEKLY_REST_COLLECT_JOB: Job = { label: 'dev.tte.nightly-e2e-weekly-rest-collect', script: 'tools/ci/nightly-e2e.ts', subcommand: 'collect', hour: 14, minute: 0, weekday: 0, args: ['--tier', 'rest'] };

/** Retries of a failed 23:00 precheck (nightly-precheck-retry.ts): a no-op unless that precheck failed and local main moved. Installed by default, not in JOBS (which pins the nightly slots). */
export const PRECHECK_RETRY_JOBS: readonly Job[] = [
  { label: 'dev.tte.nightly-e2e-submit-retry1', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 0, minute: 15, args: ['--tier', 'important'] },
  { label: 'dev.tte.nightly-e2e-submit-retry2', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 1, minute: 15, args: ['--tier', 'important'] },
];

/** Retry of a failed weekly rest precheck, Sunday 11:30 (nightly-rest.ts decideRestRetry): a no-op unless this week's rest status is `not-run` with a failed precheck, so it never resubmits after a real submit. 11:30 leaves the 14:00 rest collect time to see the run. Installed by default, not in JOBS or PRECHECK_RETRY_JOBS (those pin the nightly slots and the important tier). */
export const WEEKLY_REST_RETRY_JOB: Job = { label: 'dev.tte.nightly-e2e-weekly-rest-retry', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 11, minute: 30, weekday: 0, args: ['--tier', 'rest'] };

/** Mon and Tue 11:30 retries of a failed rest precheck (the Sunday retry above only covers Sunday), so the weekday shard submits are retried too. */
export const WEEKLY_REST_EXTRA_RETRY_JOBS: readonly Job[] = [1, 2].map((weekday) => ({ label: `dev.tte.nightly-e2e-weekly-rest-retry-d${String(weekday)}`, script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 11, minute: 30, weekday, args: ['--tier', 'rest'] }));

/** Push-and-deploy slots (push-slot.ts --slot HH; owner 2026-12-11: main is pushed and Pages deployed at 23:00, 02:00 and 05:00). Only the 23:00 slot is a LaunchAgent of its own; the 02:00 and 05:00 slots ride the collect and diagnose jobs. Installed by default, not in JOBS (which pins the nightly slots). Own template, no AbandonProcessGroup. */
export const PUSH_SLOT_JOBS: readonly Job[] = [
  { label: 'dev.tte.nightly-push-2300', script: 'tools/ci/push-slot.ts', subcommand: 'push-slot', hour: 23, minute: 0, args: ['--slot', '23'] },
];
export const PUSH_SLOT_TMPL = 'tools/ci/launchd/dev.tte.nightly-push-2300.plist.tmpl';

/** Opt-in 00:30 flake slice (`--with-flake`); not in JOBS so a plain install never schedules it. It skips itself unless `.claude/flake-nightly.on` exists. */
export const FLAKE_JOB: Job = { label: 'dev.tte.nightly-flake', script: 'tools/ci/nightly-flake.ts', subcommand: 'run', hour: 0, minute: 30 };

/** Opt-in 5-minute load/red-time sampler (`--with-metrics`); interval job, no Hour key. Never installed by a plain install. */
/** Backstop for the result watcher (nightly-watch.ts): every 15 min, a no-op unless a run is pending and no watcher is alive. Installed by default; interval job, no Hour key. */
export const WATCH_JOB: Job = { label: 'dev.tte.nightly-e2e-watch', script: 'tools/ci/nightly-watch.ts', subcommand: 'watch', hour: 0, minute: 0 };
export const WATCH_INTERVAL_SEC = 900;

/** Event-driven pc:gate tick (collects a finished PC job, submits the next sha) every 5 min, so results never wait for a coordinator tick. Installed by default; interval job, no Hour key. The tick is itself a no-op without `.claude/pc-gate.on`. */
export const PC_GATE_JOB: Job = { label: 'dev.tte.pc-gate-tick', script: 'tools/ci/pc-gate.ts', subcommand: 'tick', hour: 0, minute: 0 };
export const PC_GATE_INTERVAL_SEC = 300;
export const PC_GATE_TMPL = 'tools/ci/launchd/dev.tte.pc-gate.plist.tmpl';

/** Red-main fixer tick (redmain-fix.ts, one bounded pass) every 10 min. Installed by default; interval job, no Hour key. The pass is itself a no-op outside daytime, without `.claude/red-main.on`, or when main is not red. Reuses the pc-gate plist template. */
export const REDMAIN_JOB: Job = { label: 'dev.tte.redmain-fix-tick', script: 'tools/ci/redmain-fix.ts', subcommand: 'tick', hour: 0, minute: 0 };
export const REDMAIN_INTERVAL_SEC = 600;

/** Push deadline tick (push-deadline.ts tick, owner 2026-12-14: origin/main must move every 24 h) every 20 min: pre-run re-verify by day, push from evidence or a RED alarm at 20 h. Installed by default; interval job, no Hour key. A no-op while `.claude/push-deadline.off` exists. Reuses the pc-gate plist template; its timeout covers one re-verify run. */
export const PUSH_DEADLINE_JOB: Job = { label: 'dev.tte.push-deadline-tick', script: 'tools/ci/push-deadline.ts', subcommand: 'tick', hour: 0, minute: 0 };
const PUSH_DEADLINE_INTERVAL_SEC = 1200;
const PUSH_DEADLINE_TIMEOUT_SEC = 5400;

/** Disk guard (disk-guard-90pct.sh) every 30 min. Installed by default; its own template (REPO and HOME only), so it is rendered apart from the nightly jobs. */
export const DISK_GUARD_JOB: Job = { label: 'dev.tte.disk-guard', script: 'tools/ci/disk-guard-90pct.sh', subcommand: 'run', hour: 0, minute: 0 };
const DISK_GUARD_INTERVAL_SEC = 1800;
export const DISK_GUARD_TMPL = 'tools/ci/launchd/dev.tte.disk-guard.plist.template';

/** Red detector tick (detect-tick.ts) every 5 min (its own INTERVAL_S; the asleep gap is twice that), run through tte-run.sh so it writes the beat `detect-tick`. Installed by default; its own template (no SUBCOMMAND), interval job, no Hour key. */
export const DETECT_JOB: Job = { label: 'dev.tte.detect-tick', script: 'tools/ci/detect-tick.ts', subcommand: 'tick', hour: 0, minute: 0 };
export const DETECT_INTERVAL_SEC = 300;
export const DETECT_TMPL = 'tools/ci/launchd/dev.tte.detect-tick.plist.tmpl';

/** Serial merge runner kept alive by launchd (RunAtLoad + KeepAlive, own template, no interval; hour/minute are unused placeholders, minute 1 keeps it out of the interval-job set). `--mq-runner-only` installs or checks just this agent. */
export const MQ_RUNNER_JOB: Job = { label: 'dev.tte.mq-runner', script: 'tools/ci/mq-runner.sh', subcommand: 'run', hour: 0, minute: 1 };
export const MQ_RUNNER_TMPL = 'tools/ci/launchd/dev.tte.mq-runner.plist.tmpl';

export const METRICS_JOB: Job = { label: 'dev.tte.always5-metrics', script: 'tools/ci/always5-metrics.ts', subcommand: 'sample', hour: 0, minute: 0 };
export const METRICS_INTERVAL_SEC = 300;
export const METRICS_TMPL = 'tools/ci/launchd/dev.tte.always5-metrics.plist.tmpl';

const INTERVALS = new Map<Job, number>([[WATCH_JOB, WATCH_INTERVAL_SEC], [PC_GATE_JOB, PC_GATE_INTERVAL_SEC], [REDMAIN_JOB, REDMAIN_INTERVAL_SEC], [PUSH_DEADLINE_JOB, PUSH_DEADLINE_INTERVAL_SEC], [DISK_GUARD_JOB, DISK_GUARD_INTERVAL_SEC], [DETECT_JOB, DETECT_INTERVAL_SEC], [METRICS_JOB, METRICS_INTERVAL_SEC]]);
const intervalSec = (job: Job): number => INTERVALS.get(job) ?? METRICS_INTERVAL_SEC;

/** tte-run.sh timeout per interval job, in seconds, each below its interval (the wrapper kills a hung run so the next one starts and the beat shows exit 124). Calendar jobs are not wrapped, so they have none. */
const TIMEOUTS = new Map<Job, number>([[WATCH_JOB, 600], [PC_GATE_JOB, 240], [REDMAIN_JOB, 480], [PUSH_DEADLINE_JOB, PUSH_DEADLINE_TIMEOUT_SEC], [DISK_GUARD_JOB, 1200], [METRICS_JOB, 240]]);
const timeoutSec = (job: Job): number => TIMEOUTS.get(job) ?? METRICS_INTERVAL_SEC - 60;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fill `{{KEY}}` placeholders (XML-escaped, except keys ending `_XML`, which are trusted markup built here); throws on a placeholder left unfilled. */
export function render(tmpl: string, vars: Readonly<Record<string, string>>): string {
  const out = tmpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k: string) => (k in vars ? (k.endsWith('_XML') ? (vars[k] as string) : esc(vars[k] as string)) : m));
  const left = /\{\{[A-Z_]+\}\}/.exec(out);
  if (left) throw new Error(`unfilled placeholder ${left[0]}`);
  return out;
}

export function varsFor(job: Job, o: { repo: string; corepack: string; path: string; home: string; log: string }): Record<string, string> {
  return {
    LABEL: job.label,
    SCRIPT: job.script,
    SUBCOMMAND: job.subcommand,
    HOUR: String(job.hour),
    INTERVAL: String(intervalSec(job)),
    TIMEOUT: String(timeoutSec(job)),
    MINUTE: String(job.minute),
    ARGS_XML: (job.args ?? []).map((a) => `\n    <string>${esc(a)}</string>`).join(''),
    WEEKDAY_XML: job.weekday === undefined ? '' : `\n    <key>Weekday</key>\n    <integer>${String(job.weekday)}</integer>`,
    REPO: o.repo,
    COREPACK: o.corepack,
    PATH: o.path,
    HOME: o.home,
    LOG: o.log,
  };
}

/** Every job a plain install (plus the given opt-ins) defines. */
export function plannedJobs(argv: readonly string[]): Job[] {
  if (argv.includes('--mq-runner-only')) return [MQ_RUNNER_JOB];
  return [...(argv.includes('--with-flake') ? [...JOBS, FLAKE_JOB] : JOBS), ...PRECHECK_RETRY_JOBS, ...PUSH_SLOT_JOBS, WEEKLY_REST_JOB, ...WEEKLY_REST_EXTRA_JOBS, WEEKLY_REST_RETRY_JOB, ...WEEKLY_REST_EXTRA_RETRY_JOBS, WEEKLY_REST_COLLECT_JOB, ...WEEKLY_REST_EXTRA_COLLECT_JOBS, WATCH_JOB, PC_GATE_JOB, REDMAIN_JOB, PUSH_DEADLINE_JOB, DISK_GUARD_JOB, DETECT_JOB, MQ_RUNNER_JOB, ...(argv.includes('--with-metrics') ? [METRICS_JOB] : [])];
}

/** Labels in `launchctl list` output (`PID\tStatus\tLabel`, one header row). */
export function parseLaunchctlList(out: string): Set<string> {
  return new Set(out.split('\n').map((l) => l.trim().split(/\s+/)[2]).filter((l): l is string => !!l && l !== 'Label'));
}

/** Template text for a job (each job kind has its own template). */
export function templateFor(job: Job, t: { nightly: string; metrics: string; pcGate: string; disk: string; detect: string; push?: string; mq?: string }): string {
  return job === MQ_RUNNER_JOB && t.mq !== undefined ? t.mq : PUSH_SLOT_JOBS.includes(job) && t.push !== undefined ? t.push : job === DETECT_JOB ? t.detect : job === DISK_GUARD_JOB ? t.disk : job === PC_GATE_JOB || job === REDMAIN_JOB || job === PUSH_DEADLINE_JOB ? t.pcGate : job === METRICS_JOB || job === WATCH_JOB ? t.metrics : t.nightly;
}

const CHECK_RED_EXIT = 3;

/** Replaces the `<string>` after `<key>PATH</key>` with a fixed token, so a differing shell PATH is not "stale". */
export function normalisePlistPath(plist: string): string {
  return plist.replace(/(<key>PATH<\/key>\s*<string>)[^<]*(<\/string>)/g, '$1PATH$2');
}

/**
 * Read-only: one `RED nightly-install: <label> not loaded|stale` line per defined job that is not loaded, or whose installed plist
 * (`installed(label)`, undefined when absent) differs from `expected(label)`. Exit 3 if any RED, else 0. Never loads or unloads.
 */
export function checkLoaded(
  labels: readonly string[],
  list: () => string,
  out: (s: string) => void,
  plist?: { expected: (label: string) => string; installed: (label: string) => string | undefined },
): number {
  const loaded = parseLaunchctlList(list());
  let red = 0;
  for (const l of labels) {
    const state = !loaded.has(l) ? 'not loaded' : plist && normalisePlistPath(plist.installed(l) ?? '\0') !== normalisePlistPath(plist.expected(l)) ? 'stale' : '';
    if (!state) continue;
    red++;
    out(`RED nightly-install: ${l} ${state}\n`);
  }
  out(red ? `${String(red)} of ${String(labels.length)} defined jobs not loaded or stale (run pnpm nightly:install)\n` : `all ${String(labels.length)} defined jobs loaded and current\n`);
  return red ? CHECK_RED_EXIT : 0;
}

function sh(cmd: string): string {
  return spawnSync('/bin/sh', ['-c', cmd], { encoding: 'utf8' }).stdout.trim();
}

function runCheck(argv: readonly string[]): number {
  const repo = resolve(import.meta.dirname, '../..');
  const home = homedir();
  const rd = (f: string): string => readFileSync(join(repo, f), 'utf8');
  const t = { nightly: rd('tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl'), metrics: rd(METRICS_TMPL), pcGate: rd(PC_GATE_TMPL), disk: rd(DISK_GUARD_TMPL), detect: rd(DETECT_TMPL), push: rd(PUSH_SLOT_TMPL), mq: rd(MQ_RUNNER_TMPL) };
  const corepack = sh('command -v corepack');
  const jobs = plannedJobs(argv);
  const byLabel = new Map(jobs.map((j) => [j.label, j]));
  return checkLoaded(
    jobs.map((j) => j.label),
    () => spawnSync('launchctl', ['list'], { encoding: 'utf8' }).stdout,
    (x) => process.stdout.write(x),
    {
      expected: (l) => {
        const job = byLabel.get(l) as Job;
        return render(templateFor(job, t), varsFor(job, { repo, corepack, path: process.env['PATH'] ?? '/usr/bin:/bin', home, log: join(home, 'Library', 'Logs', `${l}.log`) }));
      },
      installed: (l) => {
        try {
          return readFileSync(join(home, 'Library', 'LaunchAgents', `${l}.plist`), 'utf8');
        } catch {
          return undefined;
        }
      },
    },
  );
}

const USAGE = 'tsx tools/ci/nightly-install.ts [--check | [--dry-run] [--uninstall]] [--with-flake] [--with-metrics] [--mq-runner-only]';
const KNOWN_FLAGS = new Set(['--check', '--dry-run', '--uninstall', '--with-flake', '--with-metrics', '--mq-runner-only']);

export function main(argv: readonly string[]): number {
  const bad = argv.find((a) => !KNOWN_FLAGS.has(a));
  if (bad !== undefined) {
    process.stderr.write(`nightly:install: unknown argument: ${bad}\nusage: ${USAGE}\n`);
    return 2;
  }
  if (argv.includes('--check')) return runCheck(argv);
  const uninstall = argv.includes('--uninstall');
  const dry = argv.includes('--dry-run');
  const repo = resolve(import.meta.dirname, '../..');
  const home = homedir();
  const agents = join(home, 'Library', 'LaunchAgents');
  const logs = join(home, 'Library', 'Logs');
  const uid = sh('id -u');
  const tmpl = readFileSync(join(repo, 'tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl'), 'utf8');
  const corepack = sh('command -v corepack');
  if (!uninstall && !corepack) {
    process.stderr.write('corepack not found on PATH\n');
    return 2;
  }
  const metricsTmpl = readFileSync(join(repo, METRICS_TMPL), 'utf8');
  const pcGateTmpl = readFileSync(join(repo, PC_GATE_TMPL), 'utf8');
  const diskTmpl = readFileSync(join(repo, DISK_GUARD_TMPL), 'utf8');
  const detectTmpl = readFileSync(join(repo, DETECT_TMPL), 'utf8');
  const pushTmpl = readFileSync(join(repo, PUSH_SLOT_TMPL), 'utf8');
  const mqTmpl = readFileSync(join(repo, MQ_RUNNER_TMPL), 'utf8');
  const jobs = plannedJobs(argv);
  for (const job of jobs) {
    const file = join(agents, `${job.label}.plist`);
    const target = `gui/${uid}/${job.label}`;
    if (uninstall) {
      process.stdout.write(`${dry ? 'would remove' : 'removing'} ${file}\n`);
      if (!dry) {
        spawnSync('launchctl', ['bootout', target], { stdio: 'ignore' });
        rmSync(file, { force: true });
      }
      continue;
    }
    const text = render(templateFor(job, { nightly: tmpl, metrics: metricsTmpl, pcGate: pcGateTmpl, disk: diskTmpl, detect: detectTmpl, push: pushTmpl, mq: mqTmpl }), varsFor(job, { repo, corepack, path: process.env['PATH'] ?? '/usr/bin:/bin', home, log: join(logs, `${job.label}.log`) }));
    if (dry) {
      process.stdout.write(`--- ${file}\n${text}\n`);
      continue;
    }
    mkdirSync(agents, { recursive: true });
    mkdirSync(logs, { recursive: true });
    mkdirSync(join(home, 'claudetmp'), { recursive: true });
    writeFileSync(file, text);
    spawnSync('launchctl', ['bootout', target], { stdio: 'ignore' });
    const r = spawnSync('launchctl', ['bootstrap', `gui/${uid}`, file], { encoding: 'utf8' });
    if (r.status !== 0) {
      process.stderr.write(`launchctl bootstrap failed for ${job.label}: ${r.stderr}\n`);
      return 1;
    }
    process.stdout.write(`installed ${job.label} (${job.subcommand} ${INTERVALS.has(job) ? `every ${String(intervalSec(job))}s` : `${String(job.hour)}:${String(job.minute).padStart(2, '0')}`})\n`);
  }
  return 0;
}

if (process.argv[1]?.endsWith('nightly-install.ts')) process.exit(main(process.argv.slice(2)));
