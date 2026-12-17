import { describe, expect, it } from 'vitest';
import { freezeFirstLine } from '../../tools/ci/coord-tick-freeze';
import { tick, type Runner } from '../../tools/ci/coord-tick';

const red = { state: 'red', freeze: { on: true, reason: 'red on main' }, failed: ['tests/e2e/a.spec.ts', 'b.spec.ts'], sha: 'abc1234def', jobId: '42' };

describe('freezeFirstLine', () => {
  it('names test, job, current sha and the --fix rule', () => {
    const l = freezeFirstLine(red, 'abc1234def');
    expect(l).toContain('tests/e2e/a.spec.ts');
    expect(l).toContain('job 42');
    expect(l).toContain('ran on current main abc1234');
    expect(l).toContain('only --fix rows merge');
  });
  it('marks an older sha as STALE', () => {
    expect(freezeFirstLine(red, '9999999aaa')).toContain('STALE: ran on abc1234, main is 9999999');
  });
  it('is null without a freeze', () => {
    expect(freezeFirstLine({ ...red, freeze: { on: false } }, 'abc1234def')).toBeNull();
    expect(freezeFirstLine(null, null)).toBeNull();
  });
  it('coord:tick puts it first', () => {
    const run: Runner = () => ({ code: 0, out: 'ok\n' });
    const lines = tick({ run, load1: () => 1, mergesSinceLastTick: () => 0, gateFreeze: () => ({ status: red, mainSha: 'abc1234def' }) });
    expect(lines[0]).toMatch(/^FREEZE pc-gate red: tests\/e2e\/a\.spec\.ts \| job 42/);
  });
});
