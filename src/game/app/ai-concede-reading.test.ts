import { describe, expect, it } from 'vitest';
import { EntityFlag, RoundPhase, type RenderView } from '@core/index';
import { createConcedeWatch, type ConcedeReading } from './ai-concede';
import { concedeReading } from './ai-concede-reading';

interface Hero { team: number; hp: number; maxHp: number; flags?: number }
interface Arc { round: number; phase: number; sudden: boolean; roundsWon: [number, number] }

function fake(heroes: Hero[], arc?: Partial<Arc>): RenderView {
  return {
    arcade: () => (arc ? { round: 1, phase: RoundPhase.fight, sudden: false, roundsWon: [0, 0], ...arc } : undefined),
    forEachCharacter: (fn: (c: unknown) => void) => { for (const h of heroes) fn({ flags: 0, ...h }); },
  } as unknown as RenderView;
}

const squad: Hero[] = [
  { team: 1, hp: 50, maxHp: 100 },
  { team: 1, hp: 100, maxHp: 100, flags: EntityFlag.benched },
  { team: 1, hp: 30, maxHp: 100, flags: EntityFlag.dead },
  { team: 1, hp: 0, maxHp: 100 },
  { team: 0, hp: 80, maxHp: 100 },
  { team: 0, hp: 60, maxHp: 100 },
];

describe('concedeReading', () => {
  it('is null in Classic and before round 1', () => {
    expect(concedeReading(fake(squad), 1, 0)).toBeNull();
    expect(concedeReading(fake(squad, { round: 0 }), 1, 0)).toBeNull();
  });

  it('sums life over benched heroes and counts the dead as 0', () => {
    const r = concedeReading(fake(squad, { round: 1 }), 1, 123);
    expect(r?.ms).toBe(123);
    expect(r?.aiHpPct).toBeCloseTo(37.5);
    expect(r?.foeHpPct).toBeCloseTo(70);
    expect(concedeReading(fake(squad, { round: 1 }), 0, 0)?.aiHpPct).toBeCloseTo(70);
  });

  it('flags the deciding round only when the foe is on match point or in sudden death', () => {
    const v = (a: Partial<Arc>): ReturnType<typeof concedeReading> => concedeReading(fake(squad, a), 1, 0);
    expect(v({ round: 1, roundsWon: [0, 0] })).toMatchObject({ round: 1, lastRound: 2 });
    expect(v({ round: 2, roundsWon: [1, 0] })).toMatchObject({ round: 2, lastRound: 2 });
    expect(v({ round: 2, roundsWon: [0, 1] })).toMatchObject({ round: 2, lastRound: 3 });
    expect(v({ round: 3, sudden: true, roundsWon: [1, 1] })).toMatchObject({ round: 3, lastRound: 3 });
    expect(v({ round: 2, roundsWon: [1, 0], phase: RoundPhase.ko })).toMatchObject({ round: 2, lastRound: 3 });
    expect(concedeReading(fake(squad, { round: 2, roundsWon: [0, 1] }), 0, 0)).toMatchObject({ lastRound: 2 });
  });

  it('feeds the watch: latches after 6000 ms, one non-hopeless frame resets', () => {
    const hopeless = fake([{ team: 1, hp: 5, maxHp: 100 }, { team: 0, hp: 90, maxHp: 100 }], { round: 2, roundsWon: [1, 0] });
    const fine = fake([{ team: 1, hp: 50, maxHp: 100 }, { team: 0, hp: 90, maxHp: 100 }], { round: 2, roundsWon: [1, 0] });
    const feed = (w: ReturnType<typeof createConcedeWatch>, v: RenderView, ms: number): boolean => w.step(concedeReading(v, 1, ms) as ConcedeReading);
    const w = createConcedeWatch();
    expect(feed(w, hopeless, 0)).toBe(false);
    expect(feed(w, hopeless, 6000)).toBe(true);
    const w2 = createConcedeWatch();
    feed(w2, hopeless, 0);
    expect(feed(w2, fine, 3000)).toBe(false);
    expect(feed(w2, hopeless, 4000)).toBe(false);
    expect(feed(w2, hopeless, 9999)).toBe(false);
    expect(feed(w2, hopeless, 10000)).toBe(true);
    const early = createConcedeWatch();
    const r1 = fake([{ team: 1, hp: 5, maxHp: 100 }, { team: 0, hp: 90, maxHp: 100 }], { round: 1 });
    feed(early, r1, 0);
    expect(feed(early, r1, 9000)).toBe(false);
  });
});
