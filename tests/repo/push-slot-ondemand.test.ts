import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nightKey, onDemandGateDecision, readOnDemandNight, recordOnDemandNight } from '../../tools/ci/push-slot-ondemand';

const RED = 'open PC gate red f1426d3 (run 20261221-153821-unit-105597) is in the push range and not flaky; no push until a green gate follows it';
const redRow = { kind: 'gate', verdict: 'red', sha: 'f1426d3aaaa', runId: 'r1' };
const never = (): boolean => false;
const night = '2026-12-21';

describe('onDemandGateDecision', () => {
  it('submits once when the only blocker is an open red with no descendant green', () => {
    expect(onDemandGateDecision({ blockers: [RED], rows: [redRow], isAncestor: never, night, recordedNight: undefined })).toEqual({ action: 'submit' });
  });
  it('does not submit twice for the same night', () => {
    expect(onDemandGateDecision({ blockers: [RED], rows: [redRow], isAncestor: never, night, recordedNight: night }).action).toBe('none');
    expect(onDemandGateDecision({ blockers: [RED], rows: [redRow], isAncestor: never, night, recordedNight: '2026-12-20' }).action).toBe('submit');
  });
  it('does not submit when a descendant green exists', () => {
    const green = { kind: 'gate', verdict: 'ok', sha: 'abc1234bbbb', runId: 'r2' };
    expect(onDemandGateDecision({ blockers: [RED], rows: [redRow, green], isAncestor: (a, b) => a === 'f1426d3aaaa' && b === 'abc1234bbbb', night, recordedNight: undefined }).action).toBe('none');
  });
  it('does not submit when another kind of blocker is present or none', () => {
    expect(onDemandGateDecision({ blockers: [RED, 'lease held'], rows: [redRow], isAncestor: never, night, recordedNight: undefined }).action).toBe('none');
    expect(onDemandGateDecision({ blockers: [], rows: [], isAncestor: never, night, recordedNight: undefined }).action).toBe('none');
  });
  it('records the night marker and keys nights by local date', () => {
    const scratch = resolve(import.meta.dirname, '../../.scratch');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'ondemand-'));
    try {
      expect(readOnDemandNight(dir)).toBeUndefined();
      recordOnDemandNight(dir, night);
      expect(readOnDemandNight(dir)).toBe(night);
    } finally { rmSync(dir, { recursive: true, force: true }); }
    expect(nightKey(new Date(2026, 11, 21, 22, 0).getTime())).toBe(night);
  });
});
