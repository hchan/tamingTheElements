import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderView } from '@core/index';
import { CALLOUT_RECTS_KEY, CHIP_RECTS_KEY } from '../hud/arcade-hud';
import { fakeScene } from './terrain-view-testkit';
import { abilityFxState, mountAbilityAuraView } from './ability-aura-view';

// Pins the snag test of tests/e2e/ability-fx.spec.ts: a rope lash and a SNAG word show on the cast, before any hit, and the lash is gone 40 ticks later.
function setup() {
  const chars = [{ id: 0, team: 0, flags: 1, x: 200, y: 300, w: 80, h: 80, dir: 1 } as RenderCharacter];
  let ready = 100;
  const view = {
    tick: 100,
    arcade: () => undefined,
    actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite: 'entanglingVines', readyTick: ready }] } : undefined),
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { chars.forEach(visit); },
    forEachStatus: () => undefined,
  } as unknown as RenderView & { tick: number };
  const arena = fakeScene();
  mountAbilityAuraView(arena.scene, view, () => false);
  return {
    scene: arena.scene,
    frame: (tick: number) => { view.tick = tick; arena.events.emit('postupdate', 0, 16); },
    cast: () => { ready += 300; },
  };
}

describe('ability aura view: snag cast (formerly e2e ability-fx snag)', () => {
  it('a lash and a SNAG word show on the cast frame and the lash is gone 40 ticks later', () => {
    const t = setup();
    t.frame(100);
    expect(abilityFxState(t.scene)?.lashes).toEqual([]);
    t.cast();
    t.frame(101);
    const s = abilityFxState(t.scene);
    expect(s?.lashes.length).toBe(1);
    expect(s?.pops.map((p) => p.word)).toContain('SNAG');
    t.frame(141);
    expect(abilityFxState(t.scene)?.lashes).toEqual([]);
  });
  it('a first sighting of the slot is not read as a cast', () => {
    const t = setup();
    t.frame(100);
    t.frame(101);
    expect(abilityFxState(t.scene)?.lashes).toEqual([]);
    expect(abilityFxState(t.scene)?.pops).toEqual([]);
  });
});

describe('ability aura view: a word under the top HUD', () => {
  it('SNAG pushed down by a status chip drops under the call-out already there instead of printing on it', () => {
    const chars = [{ id: 0, team: 0, flags: 1, x: 200, y: 90, w: 80, h: 80, dir: 1 } as RenderCharacter];
    let ready = 100;
    const view = {
      tick: 100,
      arcade: () => undefined,
      actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite: 'entanglingVines', readyTick: ready }] } : undefined),
      forEachCharacter: (visit: (c: RenderCharacter) => void) => { chars.forEach(visit); },
      forEachStatus: () => undefined,
    } as unknown as RenderView & { tick: number };
    const arena = fakeScene([], { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 });
    Object.assign(arena.scene.scale, { height: 720 });
    const word = { x: 0, y: 0, displayWidth: 60, displayHeight: 30, setOrigin: () => word, setDepth: () => word, setAlpha: () => word, setPosition: (x: number, y: number) => { word.x = x; word.y = y; return word; }, destroy: () => undefined };
    Object.assign(arena.scene.add, { text: () => word });
    const callOut = { x: 200, y: 140, w: 80, h: 24 };
    arena.scene.registry.set(CHIP_RECTS_KEY, [[{ x: 180, y: 100, w: 120, h: 30 }]]);
    arena.scene.registry.set(CALLOUT_RECTS_KEY, [callOut]);
    mountAbilityAuraView(arena.scene, view, () => false);
    const frame = (tick: number): void => { view.tick = tick; arena.events.emit('postupdate', 0, 16); };
    frame(100);
    ready += 300;
    frame(101);
    expect(word.y - word.displayHeight).toBeGreaterThanOrEqual(callOut.y + callOut.h);
  });
});
