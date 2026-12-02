/**
 * Install or remove the launchd LaunchAgents of the nightly e2e (submit 23:00; 02:00 collect with retries until 04:30, then the fix and full re-run cycles via nightly-fix.ts collect-and-fix; 09:00 read-only report). Paths (repo, corepack, PATH,
 * HOME) are filled into tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl here, at install time; nothing machine-specific is committed.
 * `pnpm nightly:install [--dry-run] [--uninstall] [--with-flake] [--with-metrics]`. launchd runs a missed calendar job once on wake.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export interface Job {
  readonly label: string;
  readonly script: string;
  readonly subcommand: 'submit' | 'submit-retry' | 'collect' | 'collect-and-fix' | 'report' | 'run' | 'sample' | 'tick' | 'watch' | 'diagnose';
  readonly hour: number;
  readonly minute: number;
}
/** Default install set. The 05:00 diagnose slot is deliberately NOT opt-in (decided 2026-11-30): it is the second pusher (runs the fix loop before the 07:00 stop) and coordinator-loop rules 1, 7 and 8 depend on it; a machine that must not run it removes it with `--uninstall`. */
export const JOBS: readonly Job[] = [
  { label: 'dev.tte.nightly-e2e-submit', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit', hour: 23, minute: 0 },
  { label: 'dev.tte.nightly-e2e-collect', script: 'tools/ci/nightly-fix.ts', subcommand: 'collect-and-fix', hour: 2, minute: 0 },
  { label: 'dev.tte.nightly-diagnose', script: 'tools/ci/nightly-diagnose-slot.ts', subcommand: 'diagnose', hour: 5, minute: 0 },
  { label: 'dev.tte.nightly-e2e-report', script: 'tools/ci/nightly-fix.ts', subcommand: 'report', hour: 9, minute: 0 },
];

/** Retries of a failed 23:00 precheck (nightly-precheck-retry.ts): a no-op unless that precheck failed and local main moved. Installed by default, not in JOBS (which pins the nightly slots). */
export const PRECHECK_RETRY_JOBS: readonly Job[] = [
  { label: 'dev.tte.nightly-e2e-submit-retry1', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 0, minute: 15 },
  { label: 'dev.tte.nightly-e2e-submit-retry2', script: 'tools/ci/nightly-e2e.ts', subcommand: 'submit-retry', hour: 1, minute: 15 },
];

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

export const METRICS_JOB: Job = { label: 'dev.tte.always5-metrics', script: 'tools/ci/always5-metrics.ts', subcommand: 'sample', hour: 0, minute: 0 };
export const METRICS_INTERVAL_SEC = 300;
export const METRICS_TMPL = 'tools/ci/launchd/dev.tte.always5-metrics.plist.tmpl';

const INTERVALS = new Map<Job, number>([[WATCH_JOB, WATCH_INTERVAL_SEC], [PC_GATE_JOB, PC_GATE_INTERVAL_SEC], [REDMAIN_JOB, REDMAIN_INTERVAL_SEC], [METRICS_JOB, METRICS_INTERVAL_SEC]]);
const intervalSec = (job: Job): number => INTERVALS.get(job) ?? METRICS_INTERVAL_SEC;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fill `{{KEY}}` placeholders (XML-escaped); throws on a placeholder left unfilled. */
export function render(tmpl: string, vars: Readonly<Record<string, string>>): string {
  const out = tmpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k: string) => (k in vars ? esc(vars[k] as string) : m));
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
    MINUTE: String(job.minute),
    REPO: o.repo,
    COREPACK: o.corepack,
    PATH: o.path,
    HOME: o.home,
    LOG: o.log,
  };
}

function sh(cmd: string): string {
  return spawnSync('/bin/sh', ['-c', cmd], { encoding: 'utf8' }).stdout.trim();
}

export function main(argv: readonly string[]): number {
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
  const jobs = [...(argv.includes('--with-flake') ? [...JOBS, FLAKE_JOB] : JOBS), ...PRECHECK_RETRY_JOBS, WATCH_JOB, PC_GATE_JOB, REDMAIN_JOB, ...(argv.includes('--with-metrics') ? [METRICS_JOB] : [])];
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
    const text = render(job === PC_GATE_JOB || job === REDMAIN_JOB ? pcGateTmpl : job === METRICS_JOB || job === WATCH_JOB ? metricsTmpl : tmpl, varsFor(job, { repo, corepack, path: process.env['PATH'] ?? '/usr/bin:/bin', home, log: join(logs, `${job.label}.log`) }));
    if (dry) {
      process.stdout.write(`--- ${file}\n${text}\n`);
      continue;
    }
    mkdirSync(agents, { recursive: true });
    mkdirSync(logs, { recursive: true });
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
