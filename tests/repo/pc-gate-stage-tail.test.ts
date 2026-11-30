import { describe, expect, it } from 'vitest';
import { NEVER_STARTED_STAGE, NO_STAGE_OUTPUT, STAGE_TAIL_LINES, analyzeFailure, failureLines, stageOutputTail } from '../../tools/ci/pc-gate-logic';

const esc = String.fromCharCode(27);
const numbered = Array.from({ length: 30 }, (_, i) => `[test:dom] ${esc}[31mline ${String(i + 1)}${esc}[0m`);
const LOG = ['gate:commit: lint ...', '[lint] ok', ...numbered, '[typecheck] fine', 'gate:commit: FAIL'].join('\n');
const CUT = ['gate:commit: lint ...', '[lint] ok', '[typecheck] fine'].join('\n');

describe('stageOutputTail', () => {
  it('returns the last 20 lines of the failing stage, ANSI stripped, prefix removed', () => {
    const t = stageOutputTail(LOG, 'test:dom');
    expect(t).toHaveLength(STAGE_TAIL_LINES);
    expect(t[0]).toBe('line 11');
    expect(t[19]).toBe('line 30');
  });
  it('returns the fallback line when the log is cut before the stage', () => {
    expect(stageOutputTail(CUT, 'test:dom')).toEqual([NO_STAGE_OUTPUT]);
    expect(stageOutputTail(LOG, null)).toEqual([NO_STAGE_OUTPUT]);
  });
  it('is printed by status lines', () => {
    const out = failureLines(analyzeFailure(LOG, 1, 'test:dom', 'raw1', (s) => s));
    expect(out).toContain('  > line 30');
    expect(failureLines(analyzeFailure(CUT, 1, 'test:dom', 'raw1', (s) => s))).toContain(`  > ${NO_STAGE_OUTPUT}`);
  });
  it('header-only log: died before summary, still prints a tail and the gpu:log command', () => {
    const header = ['== job raw-1 gate:commit on abc1234 ==', 'started 2026-11-30T02:25:25Z', ''].join('\n');
    const info = analyzeFailure(header, 143, null, 'raw-1', (s) => s);
    expect(info.cause).toContain('died before summary');
    expect(info.tail).toEqual(['== job raw-1 gate:commit on abc1234 ==', 'started 2026-11-30T02:25:25Z']);
    const out = failureLines(info);
    expect(out).toContain('  | started 2026-11-30T02:25:25Z');
    expect(out).toContain('  SIGTERM (cancelled or killed)');
    expect(out).toContain('  full log: pnpm gpu:log raw-1');
    expect(failureLines(analyzeFailure('', 1, null, 'raw-1', (s) => s))).toContain('  | (log is empty)');
  });
  it('header-only log with an incomplete gate-summary.json names the running stage', () => {
    const summary = { complete: false, running: ['lint', 'test'], stages: [], freeRamMb: 900, freeDiskGb: 30 };
    const out = failureLines(analyzeFailure('== job raw-1 ==', 137, 'test', 'raw-1', (s) => s, summary));
    expect(out[0]).toBe('stage lint exit 137: died before summary (running: lint+test)');
    expect(out).toContain('  SIGKILL, free RAM 900 MB, free disk 30 GB');
  });
  it('names a log that ends mid-run without a summary, with exit code and elapsed seconds', () => {
    const cut = ['[test:core] RUN v3 /x', `[test:core] ${esc}[32m \u2713${esc}[39m tests/core/a.test.ts (12 tests)`, `[test:core]  tests/core/b.test.ts (3`].join('\n');
    const summary = { complete: true, running: [], stages: [{ name: 'test:core', ok: false, exit: 143, sec: 412, firstError: '', failingFiles: [] }], freeRamMb: -1, freeDiskGb: -1 };
    const info = analyzeFailure(cut, 143, 'test:core', 'raw2', (s) => s, summary);
    expect(info.noSummary).toBe('log ended without summary after [test:core]  tests/core/b.test.ts (3; exit 143, elapsed 412 s');
    expect(failureLines(info)).toContain(`  ${info.noSummary ?? ''}`);
    expect(analyzeFailure(LOG.replace('gate:commit: FAIL', 'Test Files  1 failed'), 1, 'test:dom', null, (s) => s).noSummary).toBeUndefined();
  });
  it('exit 95 from the PC load guard is named, not "died before summary"', () => {
    const log = ['== job raw-9 gate:commit on 19bd640 ==', 'PC busy: load 57, MemAvailable 21616312 kB', 'job end rc=95 after 1201s MemAvailable=21108MB disk_free=621GB'].join('\n');
    const info = analyzeFailure(log, 95, null, 'raw-9', (s) => s);
    expect(info.cause).toBe('never started: PC busy (load 57, MemAvailable 21616312 kB), gave up after 1201 s; no stage ran');
    expect(info.stage).toBe(NEVER_STARTED_STAGE);
    const out = failureLines(info);
    expect(out[0]).toBe(`stage ${NEVER_STARTED_STAGE} exit 95: ${info.cause ?? ''}`);
    expect(out.join('\n')).not.toContain('died before summary');
    expect(out).toContain('  | job end rc=95 after 1201s MemAvailable=21108MB disk_free=621GB');
    expect(out).toContain('  full log: pnpm gpu:log raw-9');
  });
});
