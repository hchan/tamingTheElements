import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { GATE_FAST_LOG, defaultGateLog, gateFastLogText } from '../../tools/ci/gate-fast-log';

describe('gate-fast-log', () => {
  it('ends with the exit line, also for the skip line', () => {
    expect(gateFastLogText('NOT VERIFIED: gate:fast skipped in a builder worktree\n', 3)).toBe('NOT VERIFIED: gate:fast skipped in a builder worktree\ngate:fast exit 3\n');
    expect(gateFastLogText('', 0)).toBe('\ngate:fast exit 0\n');
  });

  const p = join('/w', GATE_FAST_LOG);
  it('uses the fresh default log for gate:fast without --gate-log', () => {
    expect(defaultGateLog('gate:fast', undefined, '/w', 1000, () => 2000)).toBe(p);
    expect(defaultGateLog('gate:fast', 'none', '/w', 1000, () => 2000)).toBe(p);
  });
  it('records no gate log when missing or stale', () => {
    expect(defaultGateLog('gate:fast', undefined, '/w', 1000, () => undefined)).toBeUndefined();
    expect(defaultGateLog('gate:fast', undefined, '/w', 1000, () => 1000)).toBeUndefined();
    expect(defaultGateLog('gate:fast', undefined, '/w', 1000, () => 500)).toBeUndefined();
  });
  it('leaves an explicit path and other gates alone', () => {
    expect(defaultGateLog('gate:fast', 'x.log', '/w', 1000, () => 2000)).toBe('x.log');
    expect(defaultGateLog('gate:commit', undefined, '/w', 1000, () => 2000)).toBeUndefined();
  });
});
