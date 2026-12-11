import { describe, expect, it } from 'vitest';
import { E2E_EXITS, RUN_SHA_MISMATCH, classify, e2eResult } from '../../tools/ci/e2e-result';

describe('e2e result contract', () => {
  it('94 is not-run with the stop-and-report step', () => {
    const c = classify(94);
    expect(c.verdict).toBe('not-run');
    expect(c.builderNext).toMatch(/stop and report/);
  });

  it('maps ok, red, usage and infra codes', () => {
    expect(classify(0).verdict).toBe('ok');
    expect(classify(1).verdict).toBe('red');
    expect(classify(98).verdict).toBe('usage');
    expect(classify(255).verdict).toBe('infra-lost');
    expect(classify(12345).name).toBe('unknown');
  });

  it('covers every documented code', () => {
    for (const c of [0, 1, 2, 3, 89, 92, 93, 94, 95, 96, 97, 98, 124, 130, 255, RUN_SHA_MISMATCH]) {
      expect(E2E_EXITS[c]?.name, String(c)).toEqual(expect.any(String));
    }
  });

  it('a result for another sha than head is not-run', () => {
    const base = { machine: 'pc' as const, lane: 'short' };
    expect(e2eResult(0, { ...base, runSha: 'a', headSha: 'a' }).verdict).toBe('ok');
    const r = e2eResult(0, { ...base, runSha: 'a', headSha: 'b' });
    expect(r.code).toBe(0);
    expect(r.verdict).toBe('not-run');
  });
});
