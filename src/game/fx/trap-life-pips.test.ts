import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { MINION_HERO_ROWS, MINION_ROWS, TRAP_BOX_PX, TRAP_LIFE_TICKS, TrapKind, type RenderView } from '@core/index';
import { publishBar } from '../hud/bar-spot';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { HEADER_H, groupSlots } from '../hud/bar-groups';
import { MAX_SLOTS, type ActionSlot, type SlotKind } from '../hud/action-bar';
import { TRAP_BLINK_TICKS } from './trap-fx';
import { TAG_RISE, mountTrapLifePips, pipFractions } from './trap-life-pips';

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
  it('a Mote Swarm drains over its owner row life', () => {
    const life = MINION_ROWS[MINION_HERO_ROWS['wispera'] ?? 0]?.life ?? 0;
    expect(life).toBeGreaterThan(TRAP_BLINK_TICKS);
    expect(pipFractions(slot(TrapKind.minion, 0, 0, life / 2), 0, ['wispera'])).toEqual([{ kind: TrapKind.minion, frac: 0.5, arming: false, urgent: false }]);
    expect(pipFractions(slot(TrapKind.minion, 0, 20, life + 20), 0, ['wispera'])[0]).toMatchObject({ frac: 1, arming: true });
  });
  it('other kinds keep their own life whoever owns them', () => {
    const traps = slot(TrapKind.puddle, 0, 0, 100);
    expect(pipFractions(traps, 0, ['wispera'])).toEqual(pipFractions(traps, 0));
  });
  it('skips a minion whose owner has no row: no pip', () => {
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

describe('Mote Swarm tag and dot pip', () => {
  const swarm = (team: number, lifeLeft = 75): number[] => [TrapKind.minion, 400, 300, team, 0, lifeLeft];
  function mount(traps: number[], tick = 0, reduced = false, side?: 0 | 1): { calls: Call[]; hudCalls: Call[]; depths: unknown[]; made: () => number; destroyed: () => boolean; emit: (e: string) => void } {
    const s = fakeScenes();
    const calls: Call[] = [];
    const depths: unknown[] = [];
    let made = 0;
    let destroyed = false;
    const g: Record<string, unknown> = new Proxy({}, {
      get: (_t, key: string) => {
        if (key === 'destroy') return () => { destroyed = true; };
        if (key === 'setDepth') return (d: unknown) => (depths.push(d), g);
        return (...args: unknown[]) => (calls.push({ fn: key, args }), g);
      },
    });
    (s.arena as unknown as { add: unknown }).add = { graphics: () => (made++, g) };
    if (side !== undefined) (s.arena as unknown as { registry: unknown }).registry = { get: (k: string) => (k === LOCAL_SIDE_KEY ? side : undefined) };
    const view = { arcade: () => ({ traps, trapOwner: ['wispera'] }), tick } as unknown as RenderView;
    mountTrapLifePips(s.arena, s.hud, view, () => reduced);
    s.emit('postupdate');
    return { calls, hudCalls: s.calls, depths, made: () => made, destroyed: () => destroyed, emit: s.emit };
  }

  const tagY = 300 + TRAP_BOX_PX / 2 - TAG_RISE;
  const tagDots = (calls: Call[]): number => calls.filter((c) => c.fn === 'fillCircle' && c.args[1] === tagY).length;
  it('draws the near motes and a tag in front of the fighters, for both sides; the foe by shape', () => {
    const own = mount(swarm(0));
    const foe = mount(swarm(1));
    expect(own.depths).toEqual([2]);
    expect(own.calls.filter((c) => c.fn === 'fillCircle').length).toBeGreaterThan(tagDots(own.calls)); // motes too
    expect(tagDots(own.calls)).toBeGreaterThan(0);
    expect(own.calls.some((c) => c.fn === 'fillTriangle')).toBe(false);
    expect(tagDots(foe.calls)).toBe(0);
    expect(foe.calls.some((c) => c.fn === 'fillTriangle')).toBe(true);
  });
  it('only the own swarm fills a HUD pip, as a column of dots and no bar', () => {
    const own = mount(swarm(0));
    expect(own.hudCalls.filter((c) => c.fn === 'fillCircle').length).toBeGreaterThan(0);
    expect(fills(own.hudCalls)).toHaveLength(1); // the backing only
    expect(mount(swarm(1)).hudCalls.filter((c) => c.fn === 'fillCircle')).toHaveLength(0);
  });
  it('side 1 gets the HUD pip and the own tag shape for its swarm, the team 0 swarm is the foe', () => {
    const own = mount(swarm(1), 0, false, 1);
    const foe = mount(swarm(0), 0, false, 1);
    expect(own.hudCalls.filter((c) => c.fn === 'fillCircle').length).toBeGreaterThan(0);
    expect(foe.hudCalls.filter((c) => c.fn === 'fillCircle')).toHaveLength(0);
    expect(own.calls.some((c) => c.fn === 'fillTriangle')).toBe(false);
    expect(tagDots(own.calls)).toBeGreaterThan(0);
    expect(foe.calls.some((c) => c.fn === 'fillTriangle')).toBe(true);
  });
  it('makes no arena graphics without a swarm, and destroys it on shutdown', () => {
    expect(mount(slot(TrapKind.gust, 0, 0, 50)).made()).toBe(0);
    const m = mount(swarm(1));
    expect(m.made()).toBe(1);
    m.emit('shutdown');
    expect(m.destroyed()).toBe(true);
  });
  it('blinks in the last moments, steady with reduced motion', () => {
    const alphaOf = (tick: number, reduced: boolean): number => fillStyles(mount(swarm(0, TRAP_BLINK_TICKS), tick, reduced).calls).at(-1)?.args[1] as number; // the tag's rail
    expect(alphaOf(5, false)).toBeLessThan(alphaOf(0, false));
    expect(alphaOf(5, true)).toBe(alphaOf(0, true));
  });
});

describe('the marks beside the action bar', () => {
  const KINDS: readonly SlotKind[] = ['ability', 'ability', 'capture', 'trap', 'weather', 'super', 'guard', 'dash', 'charge', 'swap', 'swap', 'swap', 'elemental', 'cleanse', 'run'];
  const boxes = (n: number): ActionSlot[] => KINDS.slice(0, n).map((kind) => ({ kind }) as ActionSlot);
  type Rect = { x: number; y: number; w: number; h: number };
  const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /** The dark backing of each mark (12 px wide), as the HUD painted it. */
  const backings = (calls: Call[]): Rect[] => fills(calls).map((c) => c.args as number[]).filter((a) => a[2] === 12).map(([x = 0, y = 0, w = 0, h = 0]) => ({ x, y, w, h }));

  // `k` is CSS px per logical px: below about 0.6 the boxes grow and the bar wraps to a second row.
  it.each([[undefined, 7], [undefined, MAX_SLOTS], [1, MAX_SLOTS], [0.6, MAX_SLOTS], [0.5, MAX_SLOTS], [0.4, MAX_SLOTS]] as const)('cover no box or group title (k %s, %i boxes)', (k, n) => {
    const bar = groupSlots(boxes(n), k);
    expect(bar.slots).toHaveLength(n);
    // A ready Super box glows 8 px past its edge; the icon, the key label and the words are all inside the box.
    const taken: Rect[] = [...bar.slots.map((b) => ({ x: b.x - 8, y: b.y - 8, w: b.size + 16, h: b.size + 16 })), ...bar.headers.map((h) => ({ x: h.x, y: h.y, w: h.w, h: HEADER_H }))];
    for (const kind of Object.values(TrapKind).filter((v) => v > 0)) {
      for (const count of [1, 2]) {
        const s = fakeScenes();
        publishBar(s.arena, bar.slots);
        // The swarm also paints on the arena; only the HUD marks are under test here.
        const sink: object = new Proxy({}, { get: () => () => sink });
        (s.arena as unknown as { add: unknown }).add = { graphics: () => sink };
        const traps = Array.from({ length: count }, () => slot(kind, 0, 0, 100)).flat();
        const view = { arcade: () => ({ traps, trapOwner: ['wispera', 'wispera'] }), tick: 0 } as unknown as RenderView;
        mountTrapLifePips(s.arena, s.hud, view, () => false);
        s.emit('postupdate');
        const marks = backings(s.calls);
        expect(marks, `kind ${String(kind)} x${String(count)}`).toHaveLength(count);
        for (const b of marks) {
          expect(taken.filter((t) => overlap(t, b)), `kind ${String(kind)} x${String(count)} at ${JSON.stringify(b)}`).toEqual([]);
          expect(b.x >= 0 && b.x + b.w <= 1280 && b.y >= 0 && b.y + b.h <= 720).toBe(true);
        }
      }
    }
  });

  it('local two-player marks the live traps of each player beside their own bar', () => {
    const s = fakeScenes();
    (s.arena as unknown as { registry: unknown }).registry = { get: (k: string) => k === LOCAL_TWO_KEY };
    publishBar(s.arena, [{ kind: 'ability', x: 100, y: 600, size: 80 } as ActionSlot]);
    publishBar(s.arena, [{ kind: 'ability', x: 900, y: 600, size: 80 } as ActionSlot], true);
    mountTrapLifePips(s.arena, s.hud, stubView([...slot(TrapKind.gust, 0, 0, 50), ...slot(TrapKind.gust, 1, 0, 50)]), () => false);
    s.emit('postupdate');
    const xs = backings(s.calls).map((m) => m.x);
    expect(xs).toHaveLength(2);
    expect(xs[0]).toBeLessThan(640);
    expect(xs[1]).toBeGreaterThan(900);
    // Player 2's bar is emptied while the result card covers it: no mark floats without a bar.
    publishBar(s.arena, [], true);
    s.calls.length = 0;
    s.emit('postupdate');
    expect(backings(s.calls)).toHaveLength(1);
  });

  it('go over the titles at the right end when the top row is full', () => {
    const s = fakeScenes();
    publishBar(s.arena, Array.from({ length: 8 }, (_, i) => ({ kind: 'ability', x: i * 160, y: 560, size: 160 }) as ActionSlot));
    mountTrapLifePips(s.arena, s.hud, stubView(slot(TrapKind.gust, 0, 0, 50)), () => false);
    s.emit('postupdate');
    const [mark] = backings(s.calls);
    expect((mark?.x ?? 0) + (mark?.w ?? 0)).toBeLessThanOrEqual(1280);
    expect((mark?.y ?? 0) + (mark?.h ?? 0)).toBeLessThanOrEqual(560 - HEADER_H);
  });
});
