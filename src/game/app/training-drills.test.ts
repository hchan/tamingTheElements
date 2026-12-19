import { describe, expect, it } from 'vitest';
import { cycleDrill, DRILLS, DrillTracker, drillText } from './training-drills';
import { DUMMY_MODES } from './training-dummy';

describe('training combo drills', () => {
  it('every drill forces a real dummy mode and has a positive goal', () => {
    for (const d of DRILLS) {
      expect(DUMMY_MODES).toContain(d.dummy);
    }
    expect(DRILLS.map((d) => d.goalHits)).toEqual([3, 5, 2, 3]);
  });

  it('cycles off, each drill, then off', () => {
    let d = cycleDrill(undefined);
    const seen: string[] = [];
    while (d) { seen.push(d.id); d = cycleDrill(d); }
    expect(seen).toEqual(DRILLS.map((x) => x.id));
  });

  it('ignores combos with no drill, and counts a clear once per combo', () => {
    const t = new DrillTracker();
    expect(t.record({ hits: 9, damage: 1 }).best).toBe(0);
    t.select(DRILLS[0]); // goal 3
    expect(t.record({ hits: 2, damage: 1 }, 1).clears).toBe(0);
    expect(t.record({ hits: 3, damage: 1 }, 2).clears).toBe(1);
    expect(t.record({ hits: 4, damage: 1 }, 3).clears).toBe(1);
    expect(t.record({ hits: 3, damage: 1 }, 0)).toMatchObject({ best: 4, clears: 2 });
  });

  it('selecting resets progress and text reports it', () => {
    const t = new DrillTracker();
    expect(drillText(t.progress())).toBe('Drill: off');
    t.select(DRILLS[1]);
    t.record({ hits: 2, damage: 1 }, 1);
    expect(drillText(t.progress())).toBe('Standing 5-hit: best 2 hits of 5, cleared 0x');
    t.select(DRILLS[1]);
    expect(t.progress().best).toBe(0);
  });

  it('only the 5-hit drill forces the sim hit-stun option', () => {
    expect(DRILLS.filter((d) => d.forceHitStun === true).map((d) => d.id)).toEqual(['standing5']);
  });
});
