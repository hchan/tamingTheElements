import { describe, expect, it } from 'vitest';
import { NO_STAGE_OUTPUT, STAGE_TAIL_LINES, analyzeFailure, failureLines, stageOutputTail } from '../../tools/ci/pc-gate-logic';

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
});
