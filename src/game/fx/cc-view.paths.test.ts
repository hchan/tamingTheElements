import type Phaser from 'phaser';
import { SimEventKind, abilitySlugAt, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { ccFxState, mountCcView } from './cc-view';

// Pins what tests/e2e/cc-fx.spec.ts and cc-fx-shot.spec.ts checked in a real arena (ideas/done/e2e-trophy-move-ccfx-1223.md): the view turns each
// control source into a drawn look (kind, parts), keeps the parts equal under reduced motion, and starts a crack when a freeze lets go.
function chain(): Record<string, unknown> {
  const o: Record<string, unknown> = { frame: { name: '' }, depth: 0 };
  const self: Record<string, unknown> = new Proxy(o, {
    get: (t, k: string) => {
      if (k in t) return t[k];
      if (k === 'setFrame') return (n: string) => { (t['frame'] as { name: string }).name = n; return self; };
      if (k === 'setDepth') return (d: number) => { t['depth'] = d; return self; };
      return () => self;
    },
  });
  return self;
}

function fakeScene(): { scene: Phaser.Scene; draw: () => void } {
  let draw: () => void = () => undefined;
  const scene = {
    add: { image: () => chain(), graphics: () => chain() },
    textures: { exists: () => true },
    events: { on: (_n: string, f: () => void) => { draw = f; return scene.events; }, once: () => scene.events, off: () => scene.events },
  };
  return { scene: scene as unknown as Phaser.Scene, draw: () => { draw(); } };
}

interface Src { stun?: number; mire?: number; status?: number }
const hero = (id: number): RenderCharacter =>
  ({ id, team: id & 1, flags: 0, x: 400 + id * 600, y: 500, px: 400 + id * 600, py: 500, w: 80, h: 160 }) as unknown as RenderCharacter;

/** A two-hero view where hero 1 carries `src` (an arcade stun/mire, or a status id with `statusOn`). */
function run(src: Src, reduced: boolean) {
  const st = { tick: 100, statusOn: true };
  const view = {
    get tick() { return st.tick; },
    arcade: () => src.status === undefined ? ({
      round: 0, stunLeft: (id: number) => (id === 1 ? src.stun ?? 0 : 0), rootLeft: () => 0, rootImmuneLeft: () => 0,
      mireLeft: (id: number) => (id === 1 ? src.mire ?? 0 : 0), kbSpeed: () => 0, wallBounced: () => false,
    }) : undefined,
    forEachCharacter: (f: (c: RenderCharacter) => void) => { f(hero(0)); f(hero(1)); },
    forEachProjectile: () => undefined,
    forEachStatus: (id: number, f: (s: unknown) => void) => { if (st.statusOn && id === 1 && src.status !== undefined) f({ id: src.status, expireTick: st.tick + 30 }); },
  } as unknown as RenderView;
  const f = fakeScene();
  const feed = mountCcView(f.scene, view, () => 0.5, () => reduced, () => false);
  const frame = (n = 1): void => { for (let i = 0; i < n; i++) { st.tick++; f.draw(); } };
  const foe = () => ccFxState(f.scene)?.heroes.find((h) => h.id === 1);
  return { st, frame, foe, feed, state: () => ccFxState(f.scene) };
}

describe('cc view: looks drawn from each control source (formerly e2e cc-fx)', () => {
  it('a mired foe (Puddle) draws the mired look with parts', () => {
    const t = run({ mire: 50 }, false);
    t.frame(2);
    expect(t.foe()?.kind).toBe('mired');
    expect(t.foe()?.parts).toBeGreaterThan(0);
  });
  it('reduced motion paints the same parts and segments across two steps', () => {
    const t = run({ mire: 50 }, true);
    t.frame(2);
    const a = t.foe();
    const sa = t.state();
    t.frame(2);
    const b = t.foe();
    expect(sa?.reduced).toBe(true);
    expect(a?.parts).toBeGreaterThan(0);
    expect(b?.parts).toBe(a?.parts);
    expect(b?.segs).toBe(a?.segs);
  });
  it('a stun of 40 or more ticks draws a look (reel parts)', () => {
    const t = run({ stun: 60 }, false);
    t.frame(2);
    expect(t.foe()?.kind).toBe('reel');
    expect((t.foe()?.parts ?? 0) + (t.foe()?.segs ?? 0)).toBeGreaterThan(0);
  });
  it('a Tornado hit on a stunned foe gives the gust look, not the generic reel', () => {
    let tornado = -1;
    for (let i = 0; i < 200 && tornado < 0; i++) if (abilitySlugAt(i) === 'tornado') tornado = i;
    const t = run({ stun: 60 }, false);
    t.frame(1);
    const e = { tick: t.st.tick, sourceId: 0, kind: SimEventKind.hitConfirmed, seq: 0, target: 1, ability: tornado } as unknown as SimEvent;
    t.feed([e]);
    t.frame(1);
    expect(t.foe()?.kind).toBe('gust');
  });
  it('a dazed status (Tornado with the cc flag) draws the dazed look with motes', () => {
    const t = run({ status: 10 }, false);
    t.frame(2);
    expect(t.foe()?.kind).toBe('dazed');
    expect(t.foe()?.parts).toBeGreaterThan(0);
  });
  it('a freeze that lets go (Classic Tornado) starts one crack', () => {
    const t = run({ status: 11 }, false);
    t.frame(2);
    expect(t.state()?.started.crack).toBe(0);
    t.st.statusOn = false;
    t.frame(1);
    expect(t.state()?.started.crack).toBe(1);
  });
});
