import { describe, expect, it } from 'vitest';
import { GATE_COMMAND } from '../../tools/ci/pc-job';
import { SKIPPED_EXIT, SKIP_BUILD_FAILED, buildGateSummary, parseArgs, skipReason } from '../../tools/ci/gate-pure';
import { analyzeFailure, failureLines, parseSummary } from '../../tools/ci/pc-gate-logic';
import { failedFromSummary } from '../../tools/ci/pc-gate';

describe('gate continues after the first failing stage (owner 2026-12-01)', () => {
  it('the PC gate job runs gate:commit with --keep-going, and the flag parses', () => {
    expect(GATE_COMMAND).toContain('gate:commit --keep-going');
    expect(parseArgs(['--', 'commit', '--', '--keep-going']).keepGoing).toBe(true);
  });

  it('size:check is skipped only when build failed', () => {
    expect(skipReason('size:check', [{ name: 'test', code: 1 }, { name: 'build', code: 0 }])).toBeNull();
    expect(skipReason('size:check', [{ name: 'build', code: 1 }])).toBe(SKIP_BUILD_FAILED);
    expect(skipReason('build', [{ name: 'build', code: 1 }])).toBeNull();
  });

  it('pc:gate status lists every failed stage, including the skipped one', () => {
    const rows = [
      { name: 'lint', sec: 1, code: 0 }, { name: 'test', sec: 5, code: 1 }, { name: 'build', sec: 3, code: 1 },
      { name: 'size:check', sec: 0, code: SKIPPED_EXIT },
    ];
    const text = JSON.stringify(buildGateSummary({ results: rows, totalSec: 9, head: 'abc', finishedAt: 'now' }));
    expect(failedFromSummary(text)).toEqual(['test', 'build', 'size:check']);
    const lines = failureLines(analyzeFailure('', 1, 'test', null, (s) => s, parseSummary(text)));
    expect(lines.join('\n')).toContain('failed stages (3): test, build, size:check');
    expect(lines.join('\n')).toContain(`size:check ${SKIP_BUILD_FAILED}`);
  });
});
