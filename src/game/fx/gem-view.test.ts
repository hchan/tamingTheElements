import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, GEM_STRIDE, GEM_T, GEM_TEAM_BASE, GEM_WORLD_BASE,
  GEMS_LENGTH, GemF, GemT, GemW, SimEventKind, step, type RenderView, type SimEvent,
} from '@core/index';
import { burstLife } from './gem-burst';
import { BURST_DEPTH, BURST_VIEW_SCALE, gemViewState, mountGemView, untakenGems } from './gem-view';
import { drawGem } from './gem-shapes';
import { GEM_SPOTS_KEY } from './gem-boxes';
import { recordGfx } from './record-gfx-testkit';

type Fn = () => void;
class Emitter {
  private readonly map = new Map<string, { fn: Fn; once: boolean }[]>();
  on(n: string, fn: Fn): this { this.map.set(n, [...(this.map.get(n) ?? []), { fn, once: false }]); return this; }
  once(n: string, fn: Fn): this { this.map.set(n, [...(this.map.get(n) ?? []), { fn, once: true }]); return this; }
  off(n: string, fn: Fn): this { this.map.set(n, (this.map.get(n) ?? []).filter((l) => l.fn !== fn)); return this; }
  emit(n: string): void {
    const ls = this.map.get(n) ?? [];
    this.map.set(n, ls.filter((l) => !l.once));
    for (const l of ls) l.fn();
  }
  get count(): number { let c = 0; for (const l of this.map.values()) c += l.length; return c; }
}

function setup(): { scene: Phaser.Scene; events: Emitter; calls: { fills: number; glowAlphas: number[]; destroyed: boolean; made: number; rings: number } } {
  const events = new Emitter();
  const calls = { fills: 0, glowAlphas: [] as number[], destroyed: false, made: 0, rings: 0 };
  const g: Record<string, unknown> = {
    setDepth: () => g, clear: () => g, beginPath: () => g, moveTo: () => g, lineTo: () => g, closePath: () => g, strokePath: () => g, strokeCircle: () => { calls.rings++; return g; }, lineStyle: () => g,
    fillStyle: (_c: number, a: number) => { calls.glowAlphas.push(a); return g; },
    fillPath: () => { calls.fills++; return g; },
    destroy: () => { calls.destroyed = true; },
  };
  const store = new Map<string, unknown>();
  const registry = { get: (k: string) => store.get(k), set: (k: string, v: unknown) => { store.set(k, v); } };
  const scene = { events, registry, add: { graphics: () => { calls.made++; return g; } } } as unknown as Phaser.Scene;
  return { scene, events, calls };
}

const block = (placed: number, taken: number[]): Int32Array => {
  const a = new Int32Array(GEMS_LENGTH);
  taken.forEach((t, i) => { a[i * GEM_STRIDE + GemF.x] = 100 + i; a[i * GEM_STRIDE + GemF.y] = 200; a[i * GEM_STRIDE + GemF.taken] = t; });
  a[GEM_WORLD_BASE + GemW.placed] = placed;
  return a;
};
const view = { tick: 10, arcade: () => ({ stage: 1 }), forEachCharacter: () => undefined } as unknown as RenderView;
const taken = (power: number): SimEvent => ({ tick: 10, sourceId: 0, kind: SimEventKind.gemTaken, seq: 0, team: 0, gem: 0, element: 1, power, x: 50, y: 60 });

describe('untakenGems', () => {
  it('lists untaken gems only, and none when absent or unplaced', () => {
    expect(untakenGems(undefined)).toEqual([]);
    expect(untakenGems(new Int32Array(0))).toEqual([]);
    expect(untakenGems(block(0, [0, 0, 0]))).toEqual([]);
    expect(untakenGems(block(1, [0, 1, 0]))).toEqual([{ x: 100, y: 200 }, { x: 102, y: 200 }]);
  });
});

describe('mountGemView', () => {
  it('draws the gems present and nothing when there are none', () => {
    const a = setup();
    mountGemView(a.scene, view, () => block(1, [0, 0, 0]), () => false);
    a.events.emit('postupdate');
    expect(gemViewState(a.scene)?.gems).toHaveLength(3);
    const one = recordGfx();
    drawGem(one.gfx, 'fire', 0, 0, 32, 10, false); // stage 1 is the fire stage
    expect(a.calls.fills).toBe(3 * one.calls.filter((c) => c.fn === 'fillPath').length);
    const b = setup();
    mountGemView(b.scene, view, () => undefined, () => false);
    b.events.emit('postupdate');
    expect(b.calls.made).toBe(0);
    expect(gemViewState(b.scene)?.gems).toEqual([]);
  });

  it('holds a steady glow under reduced motion', () => {
    const run = (reduced: boolean, tick: number): number[] => {
      const a = setup();
      mountGemView(a.scene, { tick, arcade: () => ({ stage: 2 }), forEachCharacter: () => undefined } as unknown as RenderView, () => block(1, [0, 1, 1]), () => reduced);
      a.events.emit('postupdate');
      return a.calls.glowAlphas;
    };
    expect(run(true, 0)).toEqual(run(true, 33));
    expect(run(false, 0)).not.toEqual(run(false, 30));
  });

  it('draws a burst for a gemTaken event and expires it', () => {
    const a = setup();
    const v = { tick: 10, arcade: () => ({ stage: 1 }), forEachCharacter: () => undefined };
    const feed = mountGemView(a.scene, v as unknown as RenderView, () => undefined, () => false);
    feed([taken(0)]);
    a.events.emit('postupdate');
    expect(gemViewState(a.scene)?.bursts).toBe(1);
    expect(a.calls.fills).toBe(10);
    v.tick = 10 + burstLife('pickup') + 1;
    a.events.emit('postupdate');
    expect(gemViewState(a.scene)?.bursts).toBe(0);
  });

  it('rings a Giant fighter and stops when the buff ends', () => {
    const a = setup();
    const gems = new Int32Array(GEMS_LENGTH);
    gems[GEM_TEAM_BASE + GemT.active] = 3;
    gems[GEM_TEAM_BASE + GemT.until] = 100;
    const v = { tick: 10, arcade: () => ({ stage: 1, gameTick: v.tick }), forEachCharacter: (f: (c: unknown) => void) => { f({ team: 0, element: 'fire', flags: 0, x: 0, y: 0, w: 40, h: 60 }); } };
    mountGemView(a.scene, v as unknown as RenderView, () => gems, () => false);
    a.events.emit('postupdate');
    expect(gemViewState(a.scene)?.rings).toBe(1);
    expect(a.calls.rings).toBe(1);
    v.tick = 100;
    a.events.emit('postupdate');
    expect(gemViewState(a.scene)?.rings).toBe(0);
  });

  it('publishes where the gems are drawn, for the floor chips to keep clear, and clears it on shutdown', () => {
    const a = setup();
    mountGemView(a.scene, view, () => block(1, [0, 1, 0]), () => false);
    a.events.emit('postupdate');
    expect(a.scene.registry.get(GEM_SPOTS_KEY)).toEqual([{ x: 100, y: 200 }, { x: 102, y: 200 }]);
    a.events.emit('shutdown');
    expect(a.scene.registry.get(GEM_SPOTS_KEY)).toEqual([]);
  });

  it('cleans up on shutdown', () => {
    const a = setup();
    mountGemView(a.scene, view, () => block(1, [0, 0, 0]), () => false);
    a.events.emit('postupdate');
    a.events.emit('shutdown');
    expect(a.calls.destroyed).toBe(true);
    expect(a.events.count).toBe(0);
    expect(gemViewState(a.scene)).toBeUndefined();
  });
});

describe('a Bubble guard that takes a hit', () => {
  const BUBBLE = 3; // GemT.active is the water power plus one; Bubble guard is power 2
  const TEAM1 = GEM_TEAM_BASE + GEM_T;
  /** A real duel on a water stage, fiara facing a water hero who holds a Bubble guard for `ticks`; the gem view draws every step. */
  function guarded(ticks: number) {
    const world = createMatch({
      simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('ishimi'), xp: 1 }],
    }, true);
    const s = world.state;
    for (let t = 0; t < 600 && (s.gems[GEM_WORLD_BASE + GemW.placed] ?? 0) === 0; t++) step(world, [0, 0]);
    for (let i = 0; i * GEM_STRIDE < GEM_TEAM_BASE; i++) s.gems[i * GEM_STRIDE + GemF.taken] = 1;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
    s.hp[1] = 10_000;
    const view = createRenderView(world);
    s.gems[TEAM1 + GemT.active] = BUBBLE;
    s.gems[TEAM1 + GemT.until] = (view.arcade()?.gameTick ?? 0) + ticks;
    const a = setup();
    mountGemView(a.scene, view, () => s.gems, () => false);
    const tick = (cmd: number): void => { step(world, [cmd, 0]); a.events.emit('postupdate'); };
    a.events.emit('postupdate');
    return { s, a, tick };
  }

  it('pops in a burst, once', () => {
    const { s, a, tick } = guarded(600);
    expect(gemViewState(a.scene)?.bursts).toBe(0);
    for (let t = 0; t < 200 && s.gems[TEAM1 + GemT.active] !== 0; t++) tick(Cmd.secondary);
    expect(s.gems[TEAM1 + GemT.active]).toBe(0);
    expect(s.hp[1]).toBe(10_000);
    expect(gemViewState(a.scene)?.bursts).toBe(1);
    tick(0);
    expect(gemViewState(a.scene)?.bursts).toBe(1);
  });

  it('runs out without a burst', () => {
    const { s, a, tick } = guarded(5);
    for (let t = 0; t < 10; t++) tick(0);
    expect(s.gems[TEAM1 + GemT.active]).toBe(0);
    expect(gemViewState(a.scene)?.bursts).toBe(0);
  });
});

describe('burst legibility minimums', () => {
  it('draws bursts above fighters at no less than 3x the painter radius', () => {
    expect(BURST_VIEW_SCALE).toBeGreaterThanOrEqual(3);
    expect(BURST_DEPTH).toBeGreaterThan(0);
  });
});
