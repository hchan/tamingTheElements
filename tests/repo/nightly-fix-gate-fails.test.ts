import { describe, expect, it } from 'vitest';
import { describeFix } from '../../tools/ci/nightly-fix-logic-report';
import type { FixStatus } from '../../tools/ci/nightly-fix-logic-types';
import { gateFails } from '../../tools/ci/nightly-gate-fails';

/** A FAIL line lies outside the last 40 lines (the fix loop's gateTail window). */
const output = [' FAIL  src/core/early.test.ts > early > times out', ...Array.from({ length: 60 }, (_, i) => `  noise ${String(i)}`)].join('\n');

describe('fix status gateFails', () => {
  it('nightly:status prints a failing test that lies outside the gate tail', () => {
    expect(output.split('\n').slice(-40).join('\n')).not.toContain('early.test.ts');
    const s: FixStatus = { state: 'red', sha: 'abcdef1234', finishedAt: '2026-12-23T04:00:00.000Z', results: [], blockers: ['gate red'], gateFails: gateFails(output) } as unknown as FixStatus;
    const text = describeFix(s).join('\n');
    expect(text).toContain('1 failing test line(s)');
    expect(text).toContain('FAIL src/core/early.test.ts > early > times out');
  });
  it('prints nothing extra without gateFails', () => {
    const s = { state: 'red', sha: 'abcdef1234', finishedAt: 'x', results: [], blockers: [] } as unknown as FixStatus;
    expect(describeFix(s).join('\n')).not.toContain('failing test line');
  });
});
