import { describe, expect, it } from 'vitest';
import {
  CONCEDE_AI_PCT,
  CONCEDE_FOE_PCT,
  CONCEDE_HOLD_MS,
  createConcedeWatch,
  type ConcedeReading,
} from './ai-concede';

const base: ConcedeReading = { ms: 0, round: 3, lastRound: 3, aiHpPct: 5, foeHpPct: 90 };
const at = (ms: number, o: Partial<ConcedeReading> = {}): ConcedeReading => ({ ...base, ...o, ms });

describe('createConcedeWatch', () => {
  it('exports the documented thresholds', () => {
    expect([CONCEDE_AI_PCT, CONCEDE_FOE_PCT, CONCEDE_HOLD_MS]).toEqual([10, 70, 6000]);
  });

  it('triggers after the hold in the last round', () => {
    const w = createConcedeWatch();
    expect(w.step(at(1000))).toBe(false);
    expect(w.step(at(6999))).toBe(false);
    expect(w.step(at(7000))).toBe(true);
  });

  it('exactly 10 and exactly 70 do not count', () => {
    const a = createConcedeWatch();
    a.step(at(0, { aiHpPct: 10 }));
    expect(a.step(at(60000, { aiHpPct: 10 }))).toBe(false);
    const b = createConcedeWatch();
    b.step(at(0, { foeHpPct: 70 }));
    expect(b.step(at(60000, { foeHpPct: 70 }))).toBe(false);
    const c = createConcedeWatch();
    c.step(at(0, { aiHpPct: 9.99, foeHpPct: 70.01 }));
    expect(c.step(at(6000, { aiHpPct: 9.99, foeHpPct: 70.01 }))).toBe(true);
  });

  it('any break resets the timer', () => {
    const w = createConcedeWatch();
    w.step(at(0));
    expect(w.step(at(5000, { aiHpPct: 40 }))).toBe(false);
    expect(w.step(at(5100))).toBe(false);
    expect(w.step(at(11099))).toBe(false);
    expect(w.step(at(11100))).toBe(true);
  });

  it('a foe dip below the threshold also resets', () => {
    const w = createConcedeWatch();
    w.step(at(0));
    w.step(at(5900, { foeHpPct: 50 }));
    expect(w.step(at(6000))).toBe(false);
  });

  it('never triggers before the last round and the round change resets', () => {
    const w = createConcedeWatch();
    expect(w.step(at(0, { round: 1 }))).toBe(false);
    expect(w.step(at(99999, { round: 1 }))).toBe(false);
    expect(w.step(at(100000))).toBe(false);
    expect(w.step(at(106000))).toBe(true);
  });

  it('stays true once triggered', () => {
    const w = createConcedeWatch();
    w.step(at(0));
    expect(w.step(at(6000))).toBe(true);
    expect(w.step(at(6010, { aiHpPct: 100, foeHpPct: 0, round: 1 }))).toBe(true);
  });

  it('honours custom options', () => {
    const w = createConcedeWatch({ aiPct: 30, foePct: 50, holdMs: 1000 });
    w.step(at(0, { aiHpPct: 25, foeHpPct: 55 }));
    expect(w.step(at(1000, { aiHpPct: 25, foeHpPct: 55 }))).toBe(true);
    const d = createConcedeWatch({ aiPct: 30, foePct: 50, holdMs: 1000 });
    d.step(at(0, { aiHpPct: 30, foeHpPct: 55 }));
    expect(d.step(at(5000, { aiHpPct: 30, foeHpPct: 55 }))).toBe(false);
  });
});
