import { describe, expect, it } from 'vitest';
import { TRAP_LIFE_TICKS, TrapKind } from '@core/index';
import { TRAP_BLINK_TICKS } from './trap-fx';
import { pipFractions } from './trap-life-pips';

const slot = (kind: number, team: number, armLeft: number, lifeLeft: number): number[] => [kind, 0, 0, team, armLeft, lifeLeft];

describe('pipFractions', () => {
  it('is empty with no traps or only free slots', () => {
    expect(pipFractions([], 0)).toEqual([]);
    expect(pipFractions(slot(0, 0, 0, 0), 0)).toEqual([]);
  });
  it('an arming trap shows a full, non-urgent, arming pip', () => {
    expect(pipFractions(slot(TrapKind.spike, 0, 12, 160), 0)).toEqual([{ kind: TrapKind.spike, frac: 1, arming: true, urgent: false }]);
  });
  it('drains with the remaining life', () => {
    const half = (TRAP_LIFE_TICKS[TrapKind.puddle] ?? 0) / 2;
    const [p] = pipFractions(slot(TrapKind.puddle, 0, 0, half), 0);
    expect(p?.frac).toBeCloseTo(0.5);
    expect(p?.urgent).toBe(false);
  });
  it('turns urgent over the last blink window', () => {
    expect(pipFractions(slot(TrapKind.fireBomb, 0, 0, TRAP_BLINK_TICKS), 0)[0]?.urgent).toBe(true);
    expect(pipFractions(slot(TrapKind.fireBomb, 0, 0, TRAP_BLINK_TICKS + 1), 0)[0]?.urgent).toBe(false);
  });
  it('keeps only the asked team', () => {
    const traps = [...slot(TrapKind.gust, 1, 0, 50), ...slot(TrapKind.gust, 0, 0, 50)];
    expect(pipFractions(traps, 0)).toHaveLength(1);
    expect(pipFractions(traps, 1)).toHaveLength(1);
  });
});
