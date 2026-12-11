import { describe, expect, it } from 'vitest';
import { overdueLines, overdueText } from '../../tools/ci/pc-channel-overdue';
import type { PcRun } from '../../tools/ci/pc-run';

const at = (h: number, m = 0): number => new Date(2026, 10, 30, h, m).getTime();
const run = (kind: PcRun['kind'], finished: number): PcRun => ({
  runId: `${kind}-${String(finished)}`, kind, sha: 'abcdef123', lastGreenSha: null, suspect: { from: null, to: 'abcdef123', count: 0 }, machine: 'pc',
  verdict: 'ok', code: 0, failing: [], logPath: null, stage: null, next: 'none', finishedAt: new Date(finished).toISOString(),
});

describe('overdueText', () => {
  it('joins every overdueLines entry with a newline', () => {
    const i = { nowMs: at(8), localMinutes: 8 * 60, runs: [] };
    const lines = overdueLines(i);
    expect(lines).toHaveLength(2);
    const text = overdueText(i);
    expect(text).toBe(lines.join('\n'));
    expect(text.split('\n')).toHaveLength(2);
    expect(text).toContain('no PcRun record');
    expect(text).toContain('nightly e2e has no record');
  });
  it('is the empty string when the channel is on time', () => {
    const now = at(12);
    const i = { nowMs: now, localMinutes: 12 * 60, runs: [run('gate', now - 10 * 60_000), run('e2e-nightly', at(1))] };
    expect(overdueLines(i)).toEqual([]);
    expect(overdueText(i)).toBe('');
  });
});
