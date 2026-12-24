import type Phaser from 'phaser';
import type { RenderCharacter, RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { idleAuraState, mountIdleAuraView } from './idle-aura-view';

// Unit twin of the per-hero probe checks in tests/e2e/idle-aura.spec.ts (e2e-trophy-move-aura-pseudo3d-1223): an element aura rides each
// hero, stays under the part cap, ages with the match, is undimmed when undisturbed and dims under a status. Expected values are literals.

type Handler = () => void;

function fakeScene(): { scene: Phaser.Scene; emit: (name: string) => void } {
  const handlers = new Map<string, Set<Handler>>();
  const set = (n: string): Set<Handler> => {
    let s = handlers.get(n);
    if (!s) handlers.set(n, (s = new Set()));
    return s;
  };
  const obj = (): unknown => new Proxy({ frame: { name: '' }, depth: 0 }, { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : () => obj()) });
  const events = {
    on: (n: string, f: Handler) => { set(n).add(f); return events; },
    once: (n: string, f: Handler) => { set(n).add(f); return events; },
    off: (n: string, f: Handler) => { set(n).delete(f); return events; },
  };
  const scene = { add: { image: obj, graphics: obj }, textures: { exists: () => true }, events } as unknown as Phaser.Scene;
  return { scene, emit: (n) => { for (const f of [...set(n)]) f(); } };
}

const hero = (id: number, sprite: string, element: string, dir: number, x: number): RenderCharacter =>
  ({ id, team: id, sprite, dir, flags: 0, x, y: 400, px: x, py: 400, w: 80, h: 80, hp: 100, maxHp: 100, restCap: 100, element }) as unknown as RenderCharacter;

function makeView(heroes: RenderCharacter[], statusOn: () => boolean): { view: RenderView; setTick: (t: number) => void } {
  let tick = 0;
  const view = {
    get tick() { return tick; },
    arcade: () => undefined,
    forEachCharacter: (v: (c: RenderCharacter) => void) => { for (const h of heroes) v(h); },
    forEachProjectile: () => undefined,
    // status id 1 is a CC status with a STATUS_LOOKS entry; the probe only needs "some status rides the hero".
    forEachStatus: (_id: number, v: (s: { id: number }) => void) => { if (statusOn()) v({ id: 1 }); },
  } as unknown as RenderView;
  return { view, setTick: (t) => { tick = t; } };
}

/** First sight at tick 40 (the aura ramps in over 16 ticks from there), then a frame at tick 60 with the ramp done. */
const ramp = (f: { emit: (n: string) => void }, setTick: (t: number) => void): void => {
  setTick(40);
  f.emit('postupdate');
  setTick(60);
  f.emit('postupdate');
};

const RACES: readonly [string, string][] = [['sindarosa', 'fire'], ['cyclonius', 'air'], ['rokcore', 'earth'], ['curomo', 'water']];

describe('idle aura probe per hero (unit twin of the idle-aura e2e)', () => {
  for (const [race, element] of RACES) {
    it(`${race}: a ${element} aura rides both heroes, under the cap, aging with the tick`, () => {
      const f = fakeScene();
      const { view, setTick } = makeView([hero(1, race, element, 0, 300), hero(2, race, element, 4, 900)], () => false);
      mountIdleAuraView(f.scene, view, () => 0, () => false, () => false);
      ramp(f, setTick);
      const a = idleAuraState(f.scene);
      expect(a?.heroes.length).toBe(2);
      for (const h of a?.heroes ?? []) {
        expect(h.element).toBe(element);
        expect(h.parts).toBeGreaterThan(0);
        expect(h.parts).toBeLessThanOrEqual(18);
        expect(h.dim).toBe(1);
      }
      expect((a?.parts ?? 0) + (a?.segs ?? 0)).toBeGreaterThan(0);
      expect(a?.reduced).toBe(false);
      expect(a?.highContrast).toBe(false);
      const age0 = a?.heroes[0]?.age ?? 0;
      setTick(80);
      f.emit('postupdate');
      const b = idleAuraState(f.scene);
      expect(b?.heroes[0]?.age ?? 0).toBeGreaterThan(age0);
      expect(b?.heroes[0]?.age).toBeCloseTo(age0 + 20, 0);
    });
  }

  it('sindarosa (fire): an undisturbed hero carries a front layer', () => {
    const f = fakeScene();
    const { view, setTick } = makeView([hero(1, 'sindarosa', 'fire', 0, 300)], () => false);
    mountIdleAuraView(f.scene, view, () => 0, () => false, () => false);
    ramp(f, setTick);
    const a = idleAuraState(f.scene);
    expect(a?.heroes.every((h) => h.dim === 1)).toBe(true);
    expect(a?.front).toBeGreaterThan(0);
  });

  it('a status on the hero dims it to 0.4 and hands the front layer to the status', () => {
    const f = fakeScene();
    const { view, setTick } = makeView([hero(1, 'sindarosa', 'fire', 0, 300)], () => true);
    mountIdleAuraView(f.scene, view, () => 0, () => false, () => false);
    ramp(f, setTick);
    const a = idleAuraState(f.scene);
    expect(a?.heroes[0]?.dim).toBe(0.4);
    expect(a?.front).toBe(0);
  });
});
