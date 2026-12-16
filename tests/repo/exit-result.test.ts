import { describe, expect, it } from 'vitest';
import { exitToResult, TEARDOWN_HANG_CODES, INFRA_LOST_CODES, NOT_RUN_CODES } from '../../tools/ci/exit-result';

import { classify } from '../../tools/ci/e2e-result';
import { analyzeFailure, failureLines } from '../../tools/ci/pc-gate-failure';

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
  it('125 is the vitest teardown hang: not-run, never red, never infra-lost, 124 stays infra-lost', () => {
    expect(TEARDOWN_HANG_CODES).toEqual([125]);
    expect(exitToResult(125).verdict).toBe('not-run');
    expect(classify(125).name).toBe('vitest teardown hang');
    expect(classify(124).name).toBe('hard-timeout');
    expect(exitToResult(124).verdict).toBe('infra-lost');
    expect(exitToResult(1).verdict).toBe('red');
  });
  it('pc:gate status shows the reason for a 125 job', () => {
    const f = analyzeFailure('RUN v4\n', 125, 'test', 'raw-9', (s) => s);
    expect(f.cause).toBe('vitest teardown hang');
    expect(failureLines(f).join('\n')).toContain('exit 125: vitest teardown hang');
  });
  it.each([1, 7, 42, 137, 254, -1, 1.5, Number.NaN, null, undefined])('unknown %s maps to a failure, never ok', (c) => {
    const r = exitToResult(c);
    expect(r.verdict).not.toBe('ok');
  });
  it('every code 1..255 is non-ok', () => {
    for (let c = 1; c <= 255; c++) expect(exitToResult(c).verdict).not.toBe('ok');
  });
});

describe('exitToResult documented router codes (slice 5b)', () => {
  it('maps 89/94/95/96 to not-run with ranOn, infra codes to infra-lost, 1 to red', () => {
    for (const c of [89, 94, 95, 96]) expect(exitToResult(c, 'pc')).toEqual({ verdict: 'not-run', coverage: 'partial', ranOn: 'pc' });
    for (const c of [3, 92, 93, 124, 255]) expect(exitToResult(c).verdict).toBe('infra-lost');
    expect(exitToResult(1)).toEqual({ verdict: 'red', coverage: 'full' });
  });
});
