import { describe, expect, it } from 'vitest';
import { buildSpec } from '../../tools/ci/e2e-route';
import { FULL_LANE_WORKERS } from '../../tools/ci/pc-job';
import { WORKERS_MAX } from '../../tools/ci/e2e-route-args';
import { P } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };
const full = (...a: string[]) => buildSpec(P('run', '--full', ...a), 'j1', 'full', src);

describe('router --workers flag on the full lane', () => {
  it('absent: the lane default, no spec override', () => {
    const s = full();
    expect(s.workers).toBeUndefined();
    expect(s.env['TTE_E2E_WORKERS']).toBe(String(FULL_LANE_WORKERS));
  });
  it('--workers 3 gives 3 workers', () => {
    const s = full('--workers', '3');
    expect(s.workers).toBe(3);
    expect(s.env['TTE_E2E_WORKERS']).toBe('3');
  });
  it('out-of-range values clamp to 1..6', () => {
    expect(WORKERS_MAX).toBe(6);
    expect(full('--workers', '0').env['TTE_E2E_WORKERS']).toBe('1');
    expect(full('--workers', '7').env['TTE_E2E_WORKERS']).toBe('6');
    expect(full('--workers', '64').workers).toBe(6);
  });
});
