import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { MotionSmoother, abilityMotionState, mountAbilityMotionView } from './ability-motion-view';

type Handler = (...a: unknown[]) => void;
interface Box { id: number; sprite: string; x: number; y: number; px: number; py: number; w: number; h: number; dir: number }

/** Scene stub: records handlers so a test can fire 'postupdate'/'shutdown'; every Graphics call is a no-op chain. */
function fakeScene(): { scene: Phaser.Scene; emit: (e: string) => void } {
  const handlers = new Map<string, Handler[]>();
  const gfx: unknown = new Proxy({}, { get: () => (): unknown => gfx });
  const events = {
    on: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); return events; },
    once: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); return events; },
    off: (e: string, f: Handler) => { handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)); return events; },
  };
  const scene = { add: { graphics: () => gfx }, events } as unknown as Phaser.Scene;
  return { scene, emit: (e) => { for (const f of [...(handlers.get(e) ?? [])]) f(); } };
}

const char = { id: 5, x: 100, y: 50, w: 40, h: 80 };
const caster = { id: 0, x: 0, y: 50, w: 40, h: 80 };
function stubView(tick: number, projectiles: Box[]): RenderView {
  return {
    tick,
    forEachCharacter: (fn: (c: typeof char) => void) => { fn(caster); fn(char); },
    forEachProjectile: (fn: (p: Box) => void) => { for (const p of projectiles) fn(p); },
  } as unknown as RenderView;
}
const shockBox: Box = { id: 9, sprite: 'groundShock', x: 10, y: 20, px: 10, py: 20, w: 100, h: 30, dir: 1 };
const pullHit = (tick: number): SimEvent =>
  ({ tick, sourceId: 0, kind: SimEventKind.hitConfirmed, seq: 0, target: 5, attacker: 0, ability: 2, strength: 1, dir: 0 });
const ZERO = { tendrils: 0, rings: 0, dust: 0, slashes: 0, debris: 0, shockwaves: 0, lureRings: 0 };

describe('abilityMotionState reader', () => {
  it('is undefined for a scene with nothing mounted', () => {
    expect(abilityMotionState(fakeScene().scene)).toBeUndefined();
  });

  it('reads all zeros when mounted but idle', () => {
    const { scene, emit } = fakeScene();
    const sm = new MotionSmoother({ positionOf: () => undefined, kindOf: () => undefined });
    mountAbilityMotionView(scene, stubView(0, []), sm, () => false);
    expect(abilityMotionState(scene)).toEqual(ZERO);
    emit('postupdate');
    expect(abilityMotionState(scene)).toEqual(ZERO);
  });

  it('reports a live shock ring after a frame', () => {
    const { scene, emit } = fakeScene();
    const sm = new MotionSmoother({ positionOf: () => undefined, kindOf: () => undefined });
    mountAbilityMotionView(scene, stubView(3, [shockBox]), sm, () => false);
    emit('postupdate');
    expect(abilityMotionState(scene)).toEqual({ ...ZERO, rings: 1 });
  });

  it('reports a tendril and 3 dust puffs for an active pull, dust 0 under reduced motion', () => {
    for (const [reduced, dust] of [[false, 3], [true, 0]] as const) {
      const { scene, emit } = fakeScene();
      const sm = new MotionSmoother({ positionOf: () => ({ x: 100, y: 50 }), kindOf: () => 'pull' });
      sm.consume([pullHit(10)]);
      mountAbilityMotionView(scene, stubView(10, []), sm, () => reduced);
      emit('postupdate');
      expect(abilityMotionState(scene)).toEqual({ ...ZERO, tendrils: 1, dust });
    }
  });

  it('is undefined again after shutdown', () => {
    const { scene, emit } = fakeScene();
    const sm = new MotionSmoother({ positionOf: () => undefined });
    mountAbilityMotionView(scene, stubView(0, []), sm, () => false);
    emit('shutdown');
    expect(abilityMotionState(scene)).toBeUndefined();
  });
});
