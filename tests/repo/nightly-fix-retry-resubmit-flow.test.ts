import { describe, expect, it } from 'vitest';
import { fix, type FixRun } from '../../tools/ci/nightly-fix';
import { RERUN_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS } from '../../tools/ci/nightly-fix-logic';
import { classifies, claudeCalls, deps, pushes, setClock, status, useHarness, writeRed } from './nightly-fix-harness';

// The whole flow through fix(): a queue-starved classification retry -> ONE bounded re-submit -> a second starvation stops with the cause; never a third submit.
const starved: FixRun = { code: 1, stdout: '', stderr: 'queued behind 2 jobs', timedOut: true, signal: 'SIGKILL' };
const START = new Date(2026, 10, 20, 2, 0, 0); // 02:00, hard stop 07:00: plenty of window for the reduced retry

function walk(failTimes: number): { timeouts: (number | undefined)[] } {
  writeRed();
  setClock(START);
  const base = deps({ clock: START });
  const timeouts: (number | undefined)[] = [];
  let n = 0;
  const d = { ...base, run: (cmd: string, args: readonly string[], cwd: string, env: Record<string, string | undefined>, t?: number): FixRun => {
    const isClassify = env['PLAYWRIGHT_JSON_OUTPUT_FILE']?.endsWith('nightly-fix-classify.json') === true && args.some((a) => a.includes('e2e-route.ts'));
    if (isClassify && n++ < failTimes) {
      timeouts.push(t);
      return starved;
    }
    if (isClassify) timeouts.push(t);
    return base.run(cmd, args, cwd, env, t);
  } };
  fix(d, false, { startMs: START.getTime() });
  return { timeouts };
}

describe('nightly-fix: queue-starved classification retry, whole flow', () => {
  useHarness();
  it('starves twice: exactly two submits (full, then reduced timeout), then stops with queued-never-started', () => {
    const { timeouts } = walk(99);
    expect(timeouts).toEqual([RERUN_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS]);
    const s = status();
    expect(s.pushed).toBe(false);
    expect(s.blockers.join('\n')).toContain('cause queued-never-started');
    expect(claudeCalls()).toHaveLength(0); // no fix rounds on unclassified reds
    expect(pushes()).toHaveLength(0);
  });
  it('starves once: the single re-submit runs and classifies, no further submit', () => {
    const { timeouts } = walk(1);
    expect(timeouts).toEqual([RERUN_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS]);
    expect(classifies).toHaveLength(1); // the harness only saw the second (non-starved) submit
    expect(status().blockers.join('\n')).not.toContain('queued-never-started');
  });
});
