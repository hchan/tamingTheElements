import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { TRAP_LIFE_TICKS, TrapKind, type RenderView } from '@core/index';
import { TRAP_BLINK_TICKS } from './trap-fx';
import { mountTrapLifePips, pipFractions } from './trap-life-pips';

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
  it('skips a kind with no life entry (minion, kind 6): no pip', () => {
    expect(TRAP_LIFE_TICKS[TrapKind.minion]).toBeUndefined();
    expect(pipFractions(slot(TrapKind.minion, 0, 0, 100), 0)).toEqual([]);
    expect(pipFractions([...slot(TrapKind.minion, 0, 0, 100), ...slot(TrapKind.gust, 0, 0, 50)], 0)).toHaveLength(1);
  });
  it('keeps only the asked team', () => {
    const traps = [...slot(TrapKind.gust, 1, 0, 50), ...slot(TrapKind.gust, 0, 0, 50)];
    expect(pipFractions(traps, 0)).toHaveLength(1);
    expect(pipFractions(traps, 1)).toHaveLength(1);
  });
});

type Call = { fn: string; args: unknown[] };

function fakeScenes(): { arena: Phaser.Scene; hud: Phaser.Scene; calls: Call[]; made: () => number; destroyed: () => boolean; emit: (e: string) => void; count: () => number } {
  const listeners = new Map<string, Set<() => void>>();
  const calls: Call[] = [];
  let made = 0;
  let destroyed = false;
  const g: Record<string, unknown> = new Proxy({}, {
    get: (_t, key: string) => {
      if (key === 'destroy') return () => { destroyed = true; };
      return (...args: unknown[]) => (calls.push({ fn: key, args }), g);
    },
  });
  const events = {
    on: (e: string, f: () => void) => ((listeners.get(e) ?? listeners.set(e, new Set()).get(e))?.add(f), events),
    once: (e: string, f: () => void) => events.on(e, f),
    off: (e: string, f: () => void) => (listeners.get(e)?.delete(f), events),
  };
  const arena = { events } as unknown as Phaser.Scene;
  const hud = { add: { graphics: () => (made++, g) } } as unknown as Phaser.Scene;
  const emit = (e: string): void => {
    for (const f of [...(listeners.get(e) ?? [])]) f();
  };
  const count = (): number => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { arena, hud, calls, made: () => made, destroyed: () => destroyed, emit, count };
}

const stubView = (traps: number[] | undefined, tick = 0): RenderView =>
  ({ arcade: () => (traps ? { traps } : undefined), tick }) as unknown as RenderView;

const fills = (calls: Call[]): Call[] => calls.filter((c) => c.fn === 'fillRect');
const fillStyles = (calls: Call[]): Call[] => calls.filter((c) => c.fn === 'fillStyle');

describe('mountTrapLifePips', () => {
  it('creates no graphics until arcade() returns a value', () => {
    const s = fakeScenes();
    const st: { traps?: number[] } = {};
    const view = { arcade: () => (st.traps ? { traps: st.traps } : undefined), tick: 0 } as unknown as RenderView;
    mountTrapLifePips(s.arena, s.hud, view, () => false);
    s.emit('postupdate');
    expect(s.made()).toBe(0);
    st.traps = [];
    s.emit('postupdate');
    expect(s.made()).toBe(1);
  });
  it('an arming trap gets an outline and no fill bar', () => {
    const s = fakeScenes();
    mountTrapLifePips(s.arena, s.hud, stubView(slot(TrapKind.spike, 0, 12, 160)), () => false);
    s.emit('postupdate');
    expect(s.calls.some((c) => c.fn === 'strokeRect')).toBe(true);
    expect(fills(s.calls)).toHaveLength(1); // the backing only
  });
  it('a live trap gets a backing plus a bar of height >= 1', () => {
    const s = fakeScenes();
    mountTrapLifePips(s.arena, s.hud, stubView(slot(TrapKind.puddle, 0, 0, (TRAP_LIFE_TICKS[TrapKind.puddle] ?? 0) / 2)), () => false);
    s.emit('postupdate');
    const f = fills(s.calls);
    expect(f).toHaveLength(2);
    expect(s.calls.some((c) => c.fn === 'strokeRect')).toBe(false);
    expect(f[1]?.args[3] as number).toBeGreaterThanOrEqual(1);
  });
  it('an urgent trap on an odd 5-tick block pulses to 0.9*0.55, steady when reduced motion', () => {
    const traps = slot(TrapKind.fireBomb, 0, 0, TRAP_BLINK_TICKS);
    const bar = (tick: number, reduced: boolean): unknown => {
      const s = fakeScenes();
      mountTrapLifePips(s.arena, s.hud, stubView(traps, tick), () => reduced);
      s.emit('postupdate');
      return fillStyles(s.calls)[1]?.args[1];
    };
    expect(bar(5, false)).toBeCloseTo(0.9 * 0.55);
    expect(bar(0, false)).toBeCloseTo(0.9);
    expect(bar(5, true)).toBeCloseTo(0.9);
  });
  it('shutdown destroys the graphics and removes the listeners', () => {
    const s = fakeScenes();
    mountTrapLifePips(s.arena, s.hud, stubView(slot(TrapKind.gust, 0, 0, 50)), () => false);
    s.emit('postupdate');
    expect(s.count()).toBeGreaterThan(0);
    s.emit('shutdown');
    expect(s.destroyed()).toBe(true);
    expect(s.count()).toBe(0);
  });
});
