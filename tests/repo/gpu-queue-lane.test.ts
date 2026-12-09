import { describe, expect, it } from 'vitest';
import { effectiveLane } from '../../tools/gpu-queue/client';

describe('effectiveLane', () => {
  it('keeps cpu-unit only when the server has raw-lane-unit, else falls back to cpu-short', () => {
    expect(effectiveLane('cpu-unit', ['raw-e2e', 'raw-lane-unit'])).toBe('cpu-unit');
    expect(effectiveLane('cpu-unit', ['raw-e2e', 'raw-priority'])).toBe('cpu-short');
    expect(effectiveLane('cpu-unit', undefined)).toBe('cpu-short');
  });
  it('never changes the e2e lanes', () => {
    for (const l of ['cpu-short', 'cpu-full'] as const) expect(effectiveLane(l, ['raw-lane-unit'])).toBe(l);
    expect(effectiveLane('cpu-full', [])).toBe('cpu-full');
  });
});
