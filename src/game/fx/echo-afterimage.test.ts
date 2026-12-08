import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { ECHO_DRIFT, ECHO_OFFSET_PX, ECHO_TINT, ECHO_ALPHA, ECHO_LIFE_TICKS, ECHO_PERIOD_TICKS, echoAlpha, echoPeriod, echoState, mountEchoAfterimage } from './echo-afterimage';
import { FLASH_MIN_GAP_TICKS } from './flash-gate';

interface FakeImg {
  visible: boolean; alpha: number; tintMode: number; tint: number; x: number; texture: { key: string }; frame: { name: string };
  flipX: boolean; originX: number; originY: number; scaleX: number; scaleY: number; rotation: number; depth: number; y: number;
  [k: string]: unknown;
}

function rig(sprite = 'echo'): {
  scene: Phaser.Scene; view: RenderView; hero: RenderCharacter; made: FakeImg[]; src: FakeImg;
  mount: (reduce?: boolean, contrast?: boolean) => ReturnType<typeof mountEchoAfterimage>;
} {
  const made: FakeImg[] = [];
  const mk = (): FakeImg => {
    const o: FakeImg = {
      visible: true, alpha: 1, tintMode: -1, tint: 0, x: 400, y: 300, texture: { key: 'echo-sheet' }, frame: { name: 'f0' },
      flipX: false, originX: 0, originY: 0, scaleX: 1, scaleY: 1, rotation: 0, depth: 1,
    };
    const chain = new Proxy(o, {
      get: (t, k: string) => {
        if (k in t) return t[k];
        return (v: unknown) => {
          if (k === 'setVisible') o.visible = v as boolean;
          if (k === 'setAlpha') o.alpha = v as number;
          if (k === 'setTintMode') o.tintMode = v as number;
          if (k === 'setTint') o.tint = v as number;
          if (k === 'setX') o.x = v as number;
          if (k === 'setDepth') o.depth = v as number;
          return chain;
        };
      },
    });
    made.push(o);
    return chain;
  };
  const src = { ...mk() };
  const hero = { id: 1, team: 0, flags: 0, x: 600, y: 500, px: 600, py: 500, w: 80, h: 160, sprite, element: 'air', dir: 0 } as unknown as RenderCharacter;
  made.length = 0;
  const view = {
    tick: 0,
    forEachCharacter: (f: (c: RenderCharacter) => void) => { f(hero); },
  } as unknown as RenderView;
  const scene = { add: { image: mk } } as unknown as Phaser.Scene;
  const fighters = { peek: () => ({ image: src as unknown as Phaser.GameObjects.Image }) };
  return {
    scene, view, hero, made, src,
    mount: (reduce = false, contrast = false) => mountEchoAfterimage(scene, view, fighters, () => ({ reduceMotion: reduce, highContrast: contrast })),
  };
}

const run = (r: ReturnType<typeof rig>, e: ReturnType<typeof rig>['mount'] extends (...a: never[]) => infer R ? R : never, from: number, to: number): void => {
  for (let t = from; t <= to; t++) {
    (r.view as { tick: number }).tick = t;
    e.frame();
  }
};

describe('echo idle afterimage', () => {
  it('throws one pale FILL-tinted copy per period, then fades it out', () => {
    const r = rig();
    const e = r.mount();
    run(r, e, 0, ECHO_PERIOD_TICKS * 3);
    expect(echoState(r.scene)?.thrown).toBe(3);
    const t0 = ECHO_PERIOD_TICKS * 2;
    // find the throw tick of period 3 and check the copy right after it
    let hit = -1;
    for (let t = t0; t <= t0 + ECHO_PERIOD_TICKS; t++) if (echoPeriod(1, t) !== echoPeriod(1, t - 1)) { hit = t; break; }
    expect(hit).toBeGreaterThan(0);
    const r2 = rig();
    const m2 = r2.mount();
    run(r2, m2, 0, hit);
    const ghost = r2.made[0];
    expect(ghost?.tintMode).toBe(1);
    expect(ghost?.visible).toBe(true);
    expect(ghost?.alpha).toBeCloseTo(ECHO_ALPHA, 5);
    expect(echoState(r2.scene)?.live).toBe(1);
    run(r2, m2, hit + 1, hit + ECHO_LIFE_TICKS);
    expect(echoState(r2.scene)?.live).toBe(0);
    expect(ghost?.visible).toBe(false);
  });
  it('is a readable second silhouette (alpha <= 0.6, offset 14 px drifting to 56, fades to 0)', () => {
    expect(ECHO_ALPHA).toBeLessThanOrEqual(0.6);
    expect(ECHO_ALPHA).toBe(0.6);
    expect(ECHO_LIFE_TICKS).toBe(19);
    expect(ECHO_TINT).toBe(0xa9c4ee);
    expect(ECHO_OFFSET_PX * (1 + ECHO_DRIFT)).toBe(56);
    expect(echoAlpha(0)).toBeCloseTo(ECHO_ALPHA, 5);
    expect(echoAlpha(ECHO_LIFE_TICKS)).toBe(0);
  });
  it('stays under the flash gate: copies are further apart than the hit-flash gap', () => {
    expect(ECHO_PERIOD_TICKS).toBeGreaterThan(FLASH_MIN_GAP_TICKS);
    expect(ECHO_LIFE_TICKS).toBeLessThan(ECHO_PERIOD_TICKS);
    const r = rig();
    const e = r.mount();
    run(r, e, 0, 1000);
    expect(echoState(r.scene)?.thrown).toBe(8);
  });
  it('throws nothing for other heroes, under reduced motion, under high contrast or while moving', () => {
    for (const [sprite, reduce, contrast, move] of [['sindarosa', false, false, false], ['echo', true, false, false], ['echo', false, true, false], ['echo', false, false, true]] as const) {
      const r = rig(sprite);
      if (move) r.hero.px = 590;
      const e = r.mount(reduce, contrast);
      run(r, e, 0, 600);
      expect(echoState(r.scene)?.thrown).toBe(0);
      expect(r.made.length).toBe(0);
    }
  });
  it('drops the copy at once when the hero is KO-ed, so it never competes with the KO fall ghost', () => {
    const r = rig();
    const e = r.mount();
    let hit = -1;
    for (let t = 1; t < ECHO_PERIOD_TICKS * 2; t++) if (echoPeriod(1, t) !== echoPeriod(1, t - 1)) { hit = t; break; }
    run(r, e, 0, hit);
    expect(echoState(r.scene)?.live).toBe(1);
    r.hero.flags = EntityFlag.dead;
    run(r, e, hit + 1, hit + 1);
    expect(echoState(r.scene)?.live).toBe(0);
    expect(r.made[0]?.visible).toBe(false);
    r.hero.flags = EntityFlag.benched;
    run(r, e, hit + 2, hit + ECHO_PERIOD_TICKS * 2);
    expect(echoState(r.scene)?.thrown).toBe(1);
  });
});
