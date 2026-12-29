import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { characterId, createMatch, createRenderView, step, type Element } from '@core/index';
import { arcadeSetup } from '../app/arcade-setup';
import { AMBIENT_LAYERS } from '../fx/stage-ambient';
import { ARENA_MAX_TEXTURE_UNITS, cameraArenaView, limitTextureBatch, mountStage, mountStageMusic } from './arena-setup';

const sceneWithCamera = (c: { width: number; height: number; zoom: number; scrollX: number; scrollY: number }): Phaser.Scene =>
  ({ cameras: { main: c } }) as unknown as Phaser.Scene;

describe('cameraArenaView', () => {
  it('is the whole camera at zoom 1', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 1, scrollX: 0, scrollY: 0 }));
    expect(v).toEqual({ x: 0, y: 0, w: 800, h: 600 });
  });

  it('shrinks around the camera centre when zoomed in', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 2, scrollX: 0, scrollY: 0 }));
    expect(v).toEqual({ x: 200, y: 150, w: 400, h: 300 });
  });

  it('follows the scroll offset', () => {
    const v = cameraArenaView(sceneWithCamera({ width: 800, height: 600, zoom: 2, scrollX: 100, scrollY: -50 }));
    expect(v).toEqual({ x: 300, y: 100, w: 400, h: 300 });
  });
});

describe('limitTextureBatch', () => {
  it('caps parallel texture units when the renderer supports it', () => {
    const calls: number[] = [];
    const scene = { game: { renderer: { renderNodes: { setMaxParallelTextureUnits: (n: number) => calls.push(n) } } } } as unknown as Phaser.Scene;
    limitTextureBatch(scene);
    expect(calls).toEqual([ARENA_MAX_TEXTURE_UNITS]);
  });

  it('is a no-op on the Canvas renderer', () => {
    const scene = { game: { renderer: {} } } as unknown as Phaser.Scene;
    expect(() => {
      limitTextureBatch(scene);
    }).not.toThrow();
  });
});

describe('mountStageMusic', () => {
  const view = (el: string | undefined): never => ({ heroElement: () => el, arcade: () => undefined }) as never;
  const arenaAudio = (): never => ({ audio: { ctx: {}, buses: { music: {} }, muted: false, isUnlocked: true } }) as never;

  it('is undefined without audio or a scored stage, and registers no cleanup', () => {
    const cleanups: (() => void)[] = [];
    expect(mountStageMusic(undefined, view('fire'), cleanups)).toBeUndefined();
    expect(mountStageMusic(arenaAudio(), view(undefined), cleanups)).toBeUndefined();
    expect(cleanups).toHaveLength(0);
  });

  it('registers a cleanup that disposes the music; later ticks do nothing', () => {
    const cleanups: (() => void)[] = [];
    const music = mountStageMusic(arenaAudio(), view('fire'), cleanups);
    expect(music).toHaveProperty('tick');
    expect(cleanups).toHaveLength(1);
    cleanups[0]?.();
    expect(() => {
      music?.tick();
    }).not.toThrow();
  });

  it('plays notes on the music bus while mounted and nothing after the cleanup runs', () => {
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
    const node = (): object => ({ connect: () => undefined, disconnect: () => undefined, frequency: param, gain: param });
    let made = 0;
    const clock = { t: 0 };
    const ctx = {
      get currentTime(): number { return clock.t; },
      createGain: node,
      createOscillator: () => { made += 1; return { ...node(), start: () => undefined, stop: () => undefined }; },
    };
    const audio = { audio: { ctx, buses: { music: {} }, muted: false, isUnlocked: true } } as never;
    const cleanups: (() => void)[] = [];
    const music = mountStageMusic(audio, view('water'), cleanups);
    music?.tick();
    clock.t = 30;
    music?.tick();
    expect(made).toBeGreaterThan(0);
    const before = made;
    cleanups[0]?.();
    clock.t = 60;
    music?.tick();
    expect(made).toBe(before);
  });
});

// random-picks-1228: the score and the particles belong to the arena the fight is in, not to the player's hero.
describe('stage music and particles follow the arena', () => {
  const ELEMENTS: readonly Element[] = ['fire', 'water', 'earth', 'air'];
  const HEROES = ['fiara', 'curomo', 'pax', 'cyclonius'] as const;

  /** A real fight of `hero` against Rokcore one tick in, plus the element the sim drew for its arena. */
  const fight = (hero: string, seed: number) => {
    const pick = { player: characterId(hero), enemy: characterId('rokcore'), level: 'normal' as const };
    const w = createMatch(arcadeSetup(pick, seed));
    const view = createRenderView(w);
    step(w, [0, 0]);
    const stage = view.arcade()?.stage ?? 0;
    return { w, view, arena: ELEMENTS[stage - 1] as Element };
  };
  /** One seed per arena element. */
  const seeds = (): Map<Element, number> => {
    const found = new Map<Element, number>();
    for (let seed = 1; found.size < ELEMENTS.length && seed < 200; seed++) found.set(fight('fiara', seed).arena, seed);
    return found;
  };

  const played = (view: never): number[] => {
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
    const pitches: number[] = [];
    const clock = { t: 0 };
    const oscillators: { frequency: { value: number } }[] = [];
    const ctx = {
      get currentTime(): number { return clock.t; },
      createGain: () => ({ connect: () => undefined, disconnect: () => undefined, gain: param }),
      createOscillator: () => {
        const osc = { frequency: { value: 0 }, connect: () => undefined, disconnect: () => undefined, start: () => undefined, stop: () => undefined };
        oscillators.push(osc);
        return osc;
      },
    };
    const music = mountStageMusic({ audio: { ctx, buses: { music: {} }, muted: false, isUnlocked: true } } as never, view, []);
    for (let i = 0; i < 8; i++) {
      music?.tick();
      clock.t += 1;
    }
    for (const o of oscillators) pitches.push(o.frequency.value);
    return pitches;
  };
  /** The score of an element, as a fight with no arena stage plays it. */
  const scoreOf = (element: Element): number[] => played({ heroElement: () => element, arcade: () => undefined } as never);

  const particleTints = (view: never): number[][] => {
    const tints: number[][] = [];
    const chain: Record<string, unknown> = {};
    for (const k of ['setOrigin', 'setDisplaySize', 'setDepth', 'setVisible']) chain[k] = () => chain;
    const scene = {
      textures: { exists: () => true },
      add: {
        image: () => chain,
        particles: (_x: number, _y: number, _tex: string, cfg: { tint: number[] }) => {
          tints.push(cfg.tint);
          const e = { setDepth: () => e, start: () => undefined, destroy: () => undefined, getAliveParticleCount: () => 0 };
          return e;
        },
      },
    } as unknown as Phaser.Scene;
    mountStage(scene, view, true).ambient?.update(false);
    return tints;
  };

  it('plays the arena element score and shows the arena particles, whatever the hero', () => {
    const bySeed = seeds();
    expect([...bySeed.keys()].sort()).toEqual([...ELEMENTS].sort());
    for (const [arena, seed] of bySeed) {
      for (const hero of HEROES) {
        const { view } = fight(hero, seed);
        expect(played(view as never), `${hero} on the ${arena} arena, music`).toEqual(scoreOf(arena));
        expect(particleTints(view as never), `${hero} on the ${arena} arena, particles`).toEqual(AMBIENT_LAYERS[arena].map((l) => [...l.tint]));
      }
    }
  });

  it('waits for the sim to draw the arena, and swaps the particles when the arena changes', () => {
    let stage = 0;
    let tick = 0;
    const view = { tick: 0, heroElement: () => 'fire', arcade: () => ({ stage }), forEachCharacter: () => undefined };
    Object.defineProperty(view, 'tick', { get: () => tick });
    const made: number[][] = [];
    let destroyed = 0;
    const image: Record<string, unknown> = {};
    for (const k of ['setOrigin', 'setDisplaySize', 'setDepth', 'setVisible']) image[k] = () => image;
    const scene = {
      textures: { exists: () => true },
      add: {
        image: () => image,
        particles: (_x: number, _y: number, _tex: string, cfg: { tint: number[] }) => {
          made.push(cfg.tint);
          const e = { setDepth: () => e, start: () => undefined, destroy: () => { destroyed++; }, getAliveParticleCount: () => 0 };
          return e;
        },
      },
    } as unknown as Phaser.Scene;
    const ambient = mountStage(scene, view as never, true).ambient;
    ambient?.update(false);
    expect(made).toEqual([]);
    for (const [n, element] of [[2, 'water'], [4, 'air']] as const) {
      stage = n;
      tick++;
      made.length = 0;
      ambient?.update(false);
      expect(made).toEqual(AMBIENT_LAYERS[element].map((l) => [...l.tint]));
    }
    expect(destroyed).toBe(AMBIENT_LAYERS.water.length);
  });
});
