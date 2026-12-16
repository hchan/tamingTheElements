import { describe, expect, it } from 'vitest';
import { parseBatchSlugs, runClaimBatch } from '../../tools/ci/pool-claim-batch';

const ok = () => ({ code: 0 });

describe('pool:check --claim-batch', () => {
  it('parses a csv into unique non-empty slugs', () => {
    expect(parseBatchSlugs('a, b,,a,c')).toEqual(['a', 'b', 'c']);
    expect(parseBatchSlugs(undefined)).toEqual([]);
    expect(parseBatchSlugs('--claim')).toEqual([]);
  });

  it('records N claims in one call, checking pacing once', () => {
    const claimed: string[] = [];
    let pacingCalls = 0;
    const out = runClaimBatch(['a', 'b', 'c', 'd', 'e'], (s) => { claimed.push(s); return ok(); }, () => { pacingCalls++; return ok(); });
    expect(out.code).toBe(0);
    expect(claimed).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(out.results).toHaveLength(5);
    expect(out.results.every((r) => r.code === 0)).toBe(true);
    expect(pacingCalls).toBe(1);
  });

  it('N=0 is a no-op', () => {
    let touched = false;
    const out = runClaimBatch([], () => { touched = true; return ok(); }, () => { touched = true; return ok(); });
    expect(out).toEqual({ code: 0, results: [] });
    expect(touched).toBe(false);
  });

  it('a held shared file refuses only its own slug with 11; the others are recorded', () => {
    const claimed: string[] = [];
    const out = runClaimBatch(['a', 'b', 'c'], (s) => {
      if (s === 'b') return { code: 11, reason: 'shared file X held by Y' };
      claimed.push(s);
      return ok();
    }, ok);
    expect(claimed).toEqual(['a', 'c']);
    expect(out.code).toBe(11);
    expect(out.results.map((r) => r.code)).toEqual([0, 11, 0]);
    expect(out.results[1]?.reason).toMatch(/shared file X/);
  });

  it('batch pacing refusal claims nothing and names exit 19 for every slug', () => {
    let claims = 0;
    const out = runClaimBatch(['a', 'b'], () => { claims++; return ok(); }, () => ({ code: 19, reason: 'retry in 1 min' }));
    expect(claims).toBe(0);
    expect(out.code).toBe(19);
    expect(out.results.map((r) => r.code)).toEqual([19, 19]);
  });
});
