import { describe, expect, it } from 'vitest';
import { parseWant, resolvePoolTarget } from '../../tools/ci/pool-queue-depth';
import { aheadBreachIn } from '../../tools/ci/slo-ahead';
import { findResult, rcMeaning, statusReport, waitForResult } from '../../tools/ci/mq-wait-pure';

// Cases added after hand-mutation probes stayed green (ideas/done/mutation-probe-ci-pure-1216.md).
describe('pool-queue-depth probes', () => {
  it('a zero override is invalid and falls through (env 0, file 0)', () => {
    expect(resolvePoolTarget(2, '0', undefined)).toBe(7);
    expect(resolvePoolTarget(2, undefined, '0')).toBe(7);
  });
  it('--want accepts only whole digits', () => {
    expect(parseWant(['--want', '5'])).toBe(5);
    expect(parseWant(['--want', '5x'])).toBeNull();
    expect(parseWant(['--want=-1'])).toBeNull();
  });
});

describe('slo-ahead probes', () => {
  it('an ESCALATE ahead line also counts as the breach', () => {
    expect(aheadBreachIn('SLO ESCALATE ahead x250: x')).toBe(true);
  });
});

describe('mq-wait-pure probes', () => {
  it('rcMeaning of an unknown code is "not merged"', () => {
    expect(rcMeaning(999)).toBe('not merged');
  });
  it('a result line needs the whole rc (glued junk is not a result; space-separated fields are)', () => {
    expect(findResult('mq: b rc=0x', 'b')).toBeUndefined();
    expect(findResult('mq: b rc=0 markers=0 why: x', 'b')?.rc).toBe(0);
    expect(findResult('mq: b rc=0  ', 'b')?.rc).toBe(0);
  });
  it('queue match is the exact branch, not a substring', () => {
    expect(statusReport('', 'feature-x\t1\n', 'feature').rc).toBe(1);
    expect(statusReport('', 'feature\t1\n', 'feature').rc).toBe(125);
  });
  it('wait gives up exactly at the deadline, not after it', () => {
    let t = 0;
    let sleeps = 0;
    const r = waitForResult('b', 10, { readLog: () => '', now: () => t, sleep: (ms) => { sleeps++; t += ms; } }, 5);
    expect(r).toBeUndefined();
    expect(sleeps).toBe(2);
  });
});
