import { describe, expect, it } from 'vitest';
import { exitToResult, INFRA_LOST_CODES, NOT_RUN_CODES } from '../../tools/ci/exit-result';

describe('exitToResult', () => {
  it('0 is the only ok, with full coverage', () => {
    expect(exitToResult(0, 'PC')).toEqual({ verdict: 'ok', coverage: 'full', ranOn: 'PC' });
  });
  it.each(NOT_RUN_CODES)('%i is not-run and never proof', (c) => {
    const r = exitToResult(c);
    expect(r.verdict).toBe('not-run');
    expect(r.coverage).toBe('partial');
  });
  it.each(INFRA_LOST_CODES)('%i is infra-lost', (c) => {
    expect(exitToResult(c).verdict).toBe('infra-lost');
  });
  it.each([1, 7, 42, 137, 254, -1, 1.5, Number.NaN, null, undefined])('unknown %s maps to a failure, never ok', (c) => {
    const r = exitToResult(c as number);
    expect(r.verdict).not.toBe('ok');
  });
  it('every code 1..255 is non-ok', () => {
    for (let c = 1; c <= 255; c++) expect(exitToResult(c).verdict).not.toBe('ok');
  });
});
