import { describe, expect, it } from 'vitest';
import { unseenText } from '../../tools/ci/pc-run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

const row = (over: Partial<PcRun> = {}): PcRun => ({
  runId: 'job1',
  kind: 'gate',
  sha: 'abcdef1234567890',
  lastGreenSha: null,
  suspect: { from: null, to: 'abcdef1234567890', count: 0 },
  machine: 'pc',
  verdict: 'ok',
  code: 0,
  failing: [],
  logPath: null,
  stage: null,
  next: 'none',
  finishedAt: '2026-12-08T10:00:00Z',
  ...over,
});

describe('unseenText', () => {
  it('prints (none) for no rows', () => {
    expect(unseenText([])).toBe('(none)');
  });

  it('prints the bare line for a gate row without tier, failing or log', () => {
    expect(unseenText([row()])).toBe('job1  gate ok code 0  abcdef1  2026-12-08T10:00:00Z');
  });

  it('adds the tier for a non-full tier only', () => {
    expect(unseenText([row({ kind: 'e2e-nightly', tier: 'rest' })])).toContain('e2e-nightly (rest) ok');
    expect(unseenText([row({ kind: 'e2e-nightly', tier: 'full' })])).toBe('job1  e2e-nightly ok code 0  abcdef1  2026-12-08T10:00:00Z');
  });

  it('appends the failing list', () => {
    expect(unseenText([row({ failing: ['a.ts:1', 'b.ts:2'] })])).toBe('job1  gate ok code 0  abcdef1  2026-12-08T10:00:00Z  a.ts:1, b.ts:2');
  });

  it('appends the log path', () => {
    expect(unseenText([row({ logPath: 'x/y.log' })])).toBe('job1  gate ok code 0  abcdef1  2026-12-08T10:00:00Z  log x/y.log');
  });

  it('cuts the sha to 7 characters', () => {
    expect(unseenText([row({ sha: '0123456789abcdef' })])).toContain('  0123456  ');
    expect(unseenText([row({ sha: '0123456789abcdef' })])).not.toContain('01234567');
  });

  it('joins rows with a newline', () => {
    const lines = unseenText([row({ runId: 'a' }), row({ runId: 'b' })]).split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]?.startsWith('a  ')).toBe(true);
    expect(lines[1]?.startsWith('b  ')).toBe(true);
  });
});
