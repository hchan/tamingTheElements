import { describe, expect, it } from 'vitest';
import { duel, PROBE_RACES, probeRace } from '../../tools/sim/move-probe';

describe('move-probe', () => {
  it('duel places the fighters at the fixed start positions', () => {
    const w = duel('fiara');
    expect([w.state.x[0], w.state.y[0], w.state.x[1], w.state.y[1]]).toEqual([300, 300, 1700, 300]);
  });

  it('probes the three documented races', () => {
    expect(PROBE_RACES).toEqual(['fiara', 'rokcore', 'wispera']);
  });

  it('probeRace reports walk, dash and reversal lines for a race', () => {
    const lines = probeRace('fiara');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^fiara speed [\d.]+ walk px\/tick [-\d.e,]+ stop after release (instant|slides) arena 1920 cross ticks \d+$/);
    expect(lines[1]).toMatch(/^fiara dash distance -?[\d.e-]+ px in 12 ticks; free again after 18$/);
    expect(lines[2]).toMatch(/^fiara reversal first 3 ticks dx -?[\d.e-]+$/);
  });

  it('dash moves forward and reversal moves back', () => {
    const lines = probeRace('rokcore');
    expect(Number(/dash distance (-?[\d.e-]+)/.exec(lines[1] ?? '')?.[1])).toBeGreaterThan(0);
    expect(Number(/dx (-?[\d.e-]+)$/.exec(lines[2] ?? '')?.[1])).toBeLessThan(0);
  });

  it('is deterministic across repeated runs', () => {
    expect(probeRace('wispera')).toEqual(probeRace('wispera'));
  });
});
