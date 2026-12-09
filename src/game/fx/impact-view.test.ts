import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { EventFx, type FxSink } from './event-fx';
import type Phaser from 'phaser';
import { IMPACT_ALPHA, IMPACT_MS, IMPACT_POOL, IMPACT_SIZE, createImpactLayer, impactAlphaAt, impactFrameAt } from './impact-view';
import { LOOP_FPS, loopFrameAt, lookup } from '../views/projectile-view';

describe('impactFrameAt', () => {
  it('walks the frames once then ends', () => {
    expect(impactFrameAt(0, 12)).toBe(0);
    expect(impactFrameAt(IMPACT_MS / 2, 12)).toBe(6);
    expect(impactFrameAt(IMPACT_MS - 1, 12)).toBe(11);
    expect(impactFrameAt(IMPACT_MS, 12)).toBe(-1);
    expect(impactFrameAt(-1, 12)).toBe(-1);
  });
  it('has an impact sheet for every element', () => {
    for (const e of ['Fire', 'Air', 'Earth', 'Water', 'Void']) expect(lookup(`impact${e}`)?.entry.coords.length).toBeGreaterThan(0);
  });
});

describe('impact readability (QA r117 item 5)', () => {
  it('is smaller than a character and fades out instead of sitting at full opacity', () => {
    expect(IMPACT_SIZE).toBeLessThanOrEqual(80);
    expect(impactAlphaAt(0)).toBe(IMPACT_ALPHA);
    expect(IMPACT_ALPHA).toBeLessThan(1);
    expect(impactAlphaAt(IMPACT_MS * 0.75)).toBeCloseTo(IMPACT_ALPHA / 2);
    expect(impactAlphaAt(IMPACT_MS)).toBe(0);
  });
});

describe('looping projectile strips', () => {
  it('cycles frames at LOOP_FPS and wraps', () => {
    expect(loopFrameAt(0, 8)).toBe(0);
    expect(loopFrameAt(1000 / LOOP_FPS + 1, 8)).toBe(1);
    expect(loopFrameAt((1000 * 8) / LOOP_FPS + 1, 8)).toBe(0);
    expect(loopFrameAt(500, 0)).toBe(0);
  });
  it('has a loop strip for the looping sprites', () => {
    for (const k of ['fireball', 'hurlRock', 'icicles', 'chaosOrb', 'windCone']) expect(lookup(`${k}Loop`)?.entry.coords.length).toBeGreaterThan(0);
  });
});

describe('EventFx impact hook', () => {
  const dmg = (attacker: number): SimEvent => ({ tick: 1, sourceId: 0, kind: SimEventKind.damage, seq: 1, target: 3, attacker, amount: 5 });
  const sinkWith = (log: string[]): FxSink => ({
    flash: () => undefined,
    burst: () => undefined,
    spark: () => undefined,
    shake: () => undefined,
    jitter: () => undefined,
    number: () => undefined,
    superCut: () => undefined,
    impact: (t, el) => log.push(`impact${String(t)}:${el}`),
  });
  it('plays the attacker element impact on a hit, but not under reduced motion', () => {
    const a: string[] = [];
    new EventFx(sinkWith(a), { reducedMotion: () => false, elementOf: (id) => (id === 1 ? 'water' : undefined) }).consume([dmg(1)]);
    expect(a).toEqual(['impact3:water']);
    const b: string[] = [];
    new EventFx(sinkWith(b), { reducedMotion: () => true, elementOf: () => 'water' }).consume([dmg(1)]);
    expect(b).toEqual([]);
  });
  it('skips the impact when the attacker has no element', () => {
    const a: string[] = [];
    new EventFx(sinkWith(a), { reducedMotion: () => false }).consume([dmg(1)]);
    expect(a).toEqual([]);
  });
});

describe('createImpactLayer (stub scene)', () => {
  type Fn = (...a: number[]) => void;
  function stub() {
    const handlers = new Map<string, Fn[]>();
    const images: { visible: boolean; alpha: number; frame: string; x: number }[] = [];
    const mkImage = () => {
      const im = { visible: true, alpha: 1, frame: 'i0', x: 0 };
      images.push(im);
      const chain = {
        setDepth: () => chain,
        setTexture: () => chain,
        setPosition: (x: number) => ((im.x = x), chain),
        setDisplaySize: () => chain,
        setVisible: (v: boolean) => ((im.visible = v), chain),
        setAlpha: (a: number) => ((im.alpha = a), chain),
        setFrame: (f: string) => ((im.frame = f), chain),
      };
      return chain;
    };
    const frames = new Set<string>();
    const tex = {
      getSourceImage: () => ({ width: 128 * 12 }),
      has: (k: string) => frames.has(k),
      add: (k: string) => frames.add(k),
    };
    const scene = {
      events: {
        on: (e: string, f: Fn) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
        once: (e: string, f: Fn) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
        off: (e: string, f: Fn) => handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)),
      },
      textures: { exists: (k: string) => k !== 'sprite:impactVoid', get: () => tex },
      add: { image: mkImage },
    };
    const update = (dt: number): void => { (handlers.get('update') ?? []).slice().forEach((h) => { h(0, dt); }); };
    return { scene: scene as unknown as Phaser.Scene, images, handlers, update, frames };
  }

  it('does nothing on update with no spawns (no listener, no images)', () => {
    const s = stub();
    createImpactLayer(s.scene, () => false);
    s.update(16);
    expect(s.handlers.get('update') ?? []).toHaveLength(0);
    expect(s.images).toHaveLength(0);
  });

  it('spawns, animates, then hides and detaches the update listener', () => {
    const s = stub();
    const layer = createImpactLayer(s.scene, () => false);
    layer.spawn(10, 20, 'fire');
    expect(s.images).toHaveLength(1);
    expect(s.frames.size).toBe(12);
    expect(s.handlers.get('update')).toHaveLength(1);
    s.update(IMPACT_MS / 2);
    expect(s.images[0]?.frame).toBe('i6');
    expect(s.images[0]?.visible).toBe(true);
    expect(s.images[0]?.alpha).toBe(impactAlphaAt(IMPACT_MS / 2));
    s.update(IMPACT_MS);
    expect(s.images[0]?.visible).toBe(false);
    expect(s.handlers.get('update')).toHaveLength(0);
  });

  it('does not advance while paused()', () => {
    const s = stub();
    let paused = true;
    const layer = createImpactLayer(s.scene, () => paused);
    layer.spawn(0, 0, 'air');
    s.update(IMPACT_MS * 2);
    expect(s.images[0]?.visible).toBe(true);
    expect(s.images[0]?.frame).toBe('i0');
    paused = false;
    s.update(IMPACT_MS * 2);
    expect(s.images[0]?.visible).toBe(false);
  });

  it('ignores a missing texture, caps at IMPACT_POOL and reuses a finished slot', () => {
    const s = stub();
    const layer = createImpactLayer(s.scene, () => false);
    layer.spawn(0, 0, 'void');
    expect(s.images).toHaveLength(0);
    for (let i = 0; i < IMPACT_POOL + 3; i++) layer.spawn(i, 0, 'earth');
    expect(s.images).toHaveLength(IMPACT_POOL);
    s.update(IMPACT_MS);
    layer.spawn(99, 0, 'water');
    expect(s.images).toHaveLength(IMPACT_POOL);
    expect(s.images.filter((i) => i.visible)).toHaveLength(1);
  });
});
