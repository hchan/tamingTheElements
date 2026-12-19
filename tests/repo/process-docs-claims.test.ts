import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AHEAD_BREACH, AHEAD_WARN } from '../../tools/ci/slo-ahead';
import { HEARTBEAT_MIN } from '../../tools/ci/pc-gate-notify';
import { RUNNING_CANCEL_MS, STALE_PENDING_MS, SUPERSEDE_PENDING_MS, WINDOW_END_MIN, WINDOW_START_MIN } from '../../tools/ci/pc-gate-logic';
import { DEADLINE_AGE_H } from '../../tools/ci/push-deadline-logic';
import { LAST_GREEN_MAX_AGE_MS } from '../../tools/ci/nightly-target';
import { STALE_TARGET_MAX_AGE_MS } from '../../tools/ci/nightly-push-history';
import { EXIT_MARKED, EXIT_NEEDS_FIX, EXIT_UNAVAILABLE, MISSED_PUSH_CHECK_HOUR } from '../../tools/ci/nightly-diagnose';
import { MAX_SPECS } from '../../tools/ci/red-reverify';
import { DEFAULT_RECENT_MERGES, RECENT_TIMEOUT_MS } from '../../tools/ci/merge-queue-recent';
import { EXIT_NEW_RED, EXIT_NEW_REPO_RED, MQ_ADD_SCRATCH, MQ_ADD_SLUG_MISMATCH } from '../../tools/ci/mq-rc';
import { BATTERY_FLOOR_PCT } from '../../tools/ci/pool-battery';
import { LAUNCH_FLOOR_GB } from '../../tools/ci/pool-disk';
import { CPU_ADAPTIVE_LOAD1 } from '../../tools/ci/cpu-slot';
import { PC_GATE_INTERVAL_SEC, REDMAIN_INTERVAL_SEC, DETECT_INTERVAL_SEC } from '../../tools/ci/nightly-install';

const read = (p: string): string => readFileSync(p, 'utf8');
const oci = read('docs/OPTIMISTIC-CI.md');
const flow = read('docs/PROCESS-FLOW.md');
const min = (ms: number): number => ms / 60_000;
const hours = (ms: number): number => ms / 3_600_000;

describe('docs/OPTIMISTIC-CI.md claims match code constants', () => {
  it('ahead trigger: warn and breach commits', () => {
    expect(oci).toContain(`warn at ${String(AHEAD_WARN)} commits, breach at ${String(AHEAD_BREACH)}`);
  });
  it('PC gate pending timers and window', () => {
    expect(oci).toContain(`after ${String(min(SUPERSEDE_PENDING_MS))} min (\`SUPERSEDE_PENDING_MS\`)`);
    expect(oci).toContain(`it has run ${String(min(RUNNING_CANCEL_MS))} min (\`RUNNING_CANCEL_MS\`)`);
    expect(oci).toContain(`at ${String(min(STALE_PENDING_MS))} min (\`STALE_PENDING_MS\`)`);
    expect(oci).toContain('Quiet 22:30-07:00');
    expect([WINDOW_START_MIN, WINDOW_END_MIN]).toEqual([22 * 60 + 30, 7 * 60]);
  });
  it('heartbeat is every 4 h', () => {
    expect(oci).toContain(`\`HEARTBEAT_MIN\` (${String(HEARTBEAT_MIN / 60)} h)`);
  });
  it('launchd tick intervals', () => {
    expect(oci).toContain(`\`dev.tte.pc-gate-tick\` (every ${String(PC_GATE_INTERVAL_SEC)} s)`);
    expect(oci).toContain(`\`dev.tte.redmain-fix-tick\` (every ${String(REDMAIN_INTERVAL_SEC)} s`);
    expect(oci).toContain('| Every 5 min | `pnpm detect:tick`');
    expect(DETECT_INTERVAL_SEC).toBe(300);
    expect(oci).toContain('2x its 300 s interval');
  });
  it('push deadline age and timeout', () => {
    expect(oci).toContain(`origin/main is ${String(DEADLINE_AGE_H)} h old or more`);
    expect(oci).toContain('5400 s timeout');
    expect(read('tools/ci/nightly-install.ts')).toContain('PUSH_DEADLINE_TIMEOUT_SEC = 5400');
  });
  it('nightly target and push age limits', () => {
    expect(oci).toContain(`at most ${String(hours(LAST_GREEN_MAX_AGE_MS))} h old, any number`);
    expect(oci).toContain(`at most ${String(hours(STALE_TARGET_MAX_AGE_MS))} h old)`);
  });
  it('important tier budget equals budgetSec', () => {
    const set = JSON.parse(read('tools/ci/e2e-nightly-set.json')) as { budgetSec: number };
    expect(oci).toContain(`budget ${String(set.budgetSec)} s`);
  });
  it('re-verify caps at MAX_SPECS spec files', () => {
    expect(oci).toContain(`(at most ${String(MAX_SPECS)})`);
  });
  it('merge:queue exits and recent-merge defaults', () => {
    expect(oci).toContain(`exit code is **${String(EXIT_NEW_RED)}**`);
    expect(oci).toContain(`exit **${String(EXIT_NEW_REPO_RED)}**`);
    expect(oci).toContain(`(warn only, ${String(RECENT_TIMEOUT_MS / 1000)} s cap)`);
    expect(oci).toContain(`(default ${String(DEFAULT_RECENT_MERGES)})`);
  });
  it('pool floors: battery, disk, load slots, job-server timers', () => {
    expect(oci).toContain(`battery is at or below ${String(BATTERY_FLOOR_PCT)} %`);
    expect(oci).toContain(`under ${String(LAUNCH_FLOOR_GB)} GB free`);
    expect(oci).toContain(`load1 < ${String(CPU_ADAPTIVE_LOAD1)}`);
    const py = read('tools/gpu-queue/ctl.py');
    expect(py).toMatch(/TTE_JOBS_REUSE_H"\) or 12\)/);
    expect(py).toMatch(/TTE_JOBS_STALE_QUEUED_H"\) or 3\)/);
    expect(oci).toContain('reuses a green of the same key for 12 h (`TTE_JOBS_REUSE_H`)');
    expect(oci).toContain('queued over 3 h (`TTE_JOBS_STALE_QUEUED_H`)');
  });
  it('red-main fixer window and the pool:check exits the exit-code test does not cover', () => {
    expect(read('tools/ci/redmain-fix-logic.ts')).toContain('startHour: 7, stopHour: 22');
    expect(oci).toContain('local 07:00-22:00 window');
    for (const [code, name, file] of [[20, 'EXIT_BLOCKED_BY', 'pool-check-deps'], [22, 'EXIT_GATE_RUNNING', 'pool-check-running-gate'], [24, 'EXIT_CLAIM_LOCK_BUSY', 'pool-claim-lock']] as const) {
      expect(read(`tools/ci/${file}.ts`)).toContain(`export const ${name} = ${String(code)};`);
      expect(oci).toMatch(new RegExp(`\\|\\s*${String(code)}\\s*\\|[^\\n]*${name}`));
    }
  });
});

describe('docs/PROCESS-FLOW.md claims match code constants', () => {
  it('window, timers and heartbeat', () => {
    expect(flow).toContain('`WINDOW_START_MIN` 22:30');
    expect(flow).toContain(`\`SUPERSEDE_PENDING_MS\` ${String(min(SUPERSEDE_PENDING_MS))} min and \`STALE_PENDING_MS\` ${String(min(STALE_PENDING_MS))} min`);
    expect(flow).toContain(`\`RUNNING_CANCEL_MS\` ${String(min(RUNNING_CANCEL_MS))} min`);
    expect(flow).toContain(`every ${String(HEARTBEAT_MIN / 60)} h`);
  });
  it('nightly:diagnose exits and the missed-push hour', () => {
    expect(flow).toContain(`exits ${String(EXIT_NEEDS_FIX)} (\`EXIT_NEEDS_FIX\`), ${String(EXIT_MARKED)} (\`EXIT_MARKED\`), ${String(EXIT_UNAVAILABLE)} (\`EXIT_UNAVAILABLE\``);
    expect(flow).toContain('after 05:00 (`MISSED_PUSH_CHECK_HOUR`)');
    expect(MISSED_PUSH_CHECK_HOUR).toBe(5);
  });
  it('mq-add refusal codes span 68..73', () => {
    expect(flow).toContain(`scratch paths (rc ${String(MQ_ADD_SCRATCH)})`);
    expect(flow).toContain(`(rc ${String(MQ_ADD_SLUG_MISMATCH)})`);
  });
  it('e2e lane threshold and precheck cap', () => {
    expect(read('tools/ci/e2e-route-lanes.ts')).toContain('LANE_TEST_LIMIT = 150');
    expect(flow).toContain('150 tests or fewer');
    expect(flow).toContain('over 150 tests is full');
    expect(read('tools/ci/nightly-precheck.ts')).toContain('PRECHECK_TIMEOUT_MS = 90 * 60_000');
    expect(flow).toContain('90 min cap');
  });
  it('the nightly stages that read pc:gate are the four named', () => {
    const named = ['nightly-push.ts', 'nightly-diagnose.ts', 'nightly-diagnose-slot.ts', 'nightly-fix.ts'];
    const not = ['nightly-collect-precheck.ts', 'nightly-fix-loop.ts', 'nightly-fix-prep.ts'];
    for (const f of named) expect(read(`tools/ci/${f}`), f).toMatch(/pc[-:]gate/i);
    for (const f of not) expect(read(`tools/ci/${f}`), f).not.toMatch(/pc[-:]gate/i);
    expect(flow).toContain('Four nightly stages read');
  });
});
