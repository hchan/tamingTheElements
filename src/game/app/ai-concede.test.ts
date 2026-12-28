import { describe, expect, it, vi } from 'vitest';
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
import { RoundPhase, TICK_MS, type RenderView } from '@core/index';
import { DEFAULT_PICK } from './arcade-pick';
import { arcadeLaunch, type ArcadeResult } from './arcade-setup';
import {
  CONCEDE_AI_PCT,
  CONCEDE_FOE_PCT,
  CONCEDE_HOLD_MS,
  createConcedeWatch,
  mountAiConcede,
  type ConcedeReading,
} from './ai-concede';
import { guardFrameListeners, PartFaults } from '../scenes/arena-faults';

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

type Tick = (t: number, d: number) => void;
/** The sim tick the stub view reports: `frame` advances it with the frame time, `idle` does not (a held sim). */
let simTick = 0;
function scene(): { events: Parameters<typeof mountAiConcede>[0]; frame: (d: number) => void; idle: (d: number) => void; ticks: () => number } {
  const fns = new Set<Tick>();
  const run = (d: number): void => { for (const f of [...fns]) f(0, d); };
  return {
    events: { on: (_e, f) => fns.add(f), off: (_e, f) => fns.delete(f), once: () => undefined },
    frame: (d) => { simTick += d / TICK_MS; run(d); },
    idle: run,
    ticks: () => fns.size,
  };
}
/** Deciding round (team 0 on match point); AI (team 1) at 5 %, foe at 90 %. */
function view(aiHp = 5): RenderView {
  return {
    get tick() { return simTick; },
    arcade: () => ({ round: 3, phase: RoundPhase.fight, sudden: false, roundsWon: [1, 0] }),
    forEachCharacter: (fn: (c: unknown) => void) => { fn({ team: 1, hp: aiHp, maxHp: 100, flags: 0 }); fn({ team: 0, hp: 90, maxHp: 100, flags: 0 }); },
  } as unknown as RenderView;
}

describe('mountAiConcede', () => {
  it('concedes once after the hold in a deciding round, then stops listening', () => {
    const s = scene();
    const onConcede = vi.fn();
    mountAiConcede(s.events, view(), onConcede);
    s.frame(1000);
    s.frame(CONCEDE_HOLD_MS - 1000);
    expect(onConcede).not.toHaveBeenCalled();
    s.frame(1000);
    s.frame(2000);
    expect(onConcede).toHaveBeenCalledTimes(1);
    expect(s.ticks()).toBe(0);
  });
  it('a result that cannot open stops the game instead of passing for a broken view', () => {
    const s = scene();
    guardFrameListeners(new PartFaults(), { events: s.events });
    mountAiConcede(s.events, view(), () => { throw new Error('no results'); });
    s.frame(1000);
    expect(() => { s.frame(CONCEDE_HOLD_MS); }).toThrow('the results could not open');
  });
  it('does not count time while the sim is held (the pause dialog is up and frames keep coming)', () => {
    const s = scene();
    const onConcede = vi.fn();
    mountAiConcede(s.events, view(), onConcede);
    s.frame(1000);
    for (let i = 0; i < 60; i++) s.idle(1000);
    expect(onConcede).not.toHaveBeenCalled();
    s.frame(CONCEDE_HOLD_MS);
    expect(onConcede).toHaveBeenCalledTimes(1);
  });
  it('does not concede when the AI is healthy', () => {
    const s = scene();
    const onConcede = vi.fn();
    mountAiConcede(s.events, view(50), onConcede);
    for (let i = 0; i < 20; i++) s.frame(1000);
    expect(onConcede).not.toHaveBeenCalled();
  });
});

describe('arcadeLaunch aiConcede', () => {
  const run = (pick: typeof DEFAULT_PICK & { local?: boolean }, aiConcede?: boolean): { results: ArcadeResult[]; s: ReturnType<typeof scene> } => {
    const results: ArcadeResult[] = [];
    const s = scene();
    const launch = arcadeLaunch(pick, 1, {
      record: true,
      replays: { add: () => Promise.resolve() },
      onResult: (r) => results.push(r),
      ...(aiConcede === undefined ? {} : { aiConcede }),
    });
    launch.arcadeView?.({ events: s.events } as never, view(), () => 0);
    return { results, s };
  };
  it('reports one win with no replay when on in vs-AI mode', () => {
    const { results, s } = run(DEFAULT_PICK, true);
    for (let i = 0; i < 20; i++) s.frame(1000);
    expect(results).toHaveLength(1);
    expect(results[0]?.outcome).toBe('win');
    expect(results[0]?.replay).toBeUndefined();
    expect(results[0]?.gaveUp).toBe(true);
  });
  it('never concedes with the flag off (default) or in two-player', () => {
    for (const [pick, flag] of [[DEFAULT_PICK, undefined], [DEFAULT_PICK, false], [{ ...DEFAULT_PICK, local: true }, true]] as const) {
      const { results, s } = run(pick, flag);
      for (let i = 0; i < 20; i++) s.frame(1000);
      expect(results).toHaveLength(0);
    }
  });
});
