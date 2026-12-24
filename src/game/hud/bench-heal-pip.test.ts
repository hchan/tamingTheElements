import { describe, expect, it } from 'vitest';
import { BENCH_HEAL_PIP_ALPHA, benchHealPip } from './bench-heal-ready';

// Pins e2e bench-heal-pip-shot.spec.ts: a hurt partner shows the plus ready, the shared support cooldown after a heal shows it
// dim (cooling), so the two states draw differently; nothing to heal shows no pip.
const base = { readyIn: 0, hasPartner: true, full: false, dead: false };

describe('bench heal pip states', () => {
  it('is ready for a hurt living partner and cooling while the shared pool recharges', () => {
    expect(benchHealPip(base)).toBe('ready');
    expect(benchHealPip({ ...base, readyIn: 40 })).toBe('cooling');
  });
  it('draws ready and cooling at different alpha', () => {
    expect(BENCH_HEAL_PIP_ALPHA.ready).toBeGreaterThan(BENCH_HEAL_PIP_ALPHA.cooling);
  });
  it('shows no pip with no partner, a dead partner or a full one', () => {
    expect(benchHealPip({ ...base, hasPartner: false })).toBeUndefined();
    expect(benchHealPip({ ...base, dead: true })).toBeUndefined();
    expect(benchHealPip({ ...base, full: true })).toBeUndefined();
  });
});
