import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type Element, type RenderCharacter, type RenderView } from '@core/index';
import { StageMusicPlayer } from '../audio/stage-music-player';
import { AMBIENT_LAYERS } from '../fx/stage-ambient';
import { ev, mount } from '../fx/terrain-view-testkit';
import { mountStage, mountStageMusic } from './arena-setup';

/**
 * Every Arcade stage (1 fire .. 4 air, and the Void against a void fighter) with a hero of another element: the ambient
 * particles and the music are the stage's, not the hero's, and the Void is never spoken of as an element stage.
 */
const STAGES: readonly { name: string; stage: number; voidFoe: boolean; want: Element }[] = [
  { name: 'fire', stage: 1, voidFoe: false, want: 'fire' },
  { name: 'water', stage: 2, voidFoe: false, want: 'water' },
  { name: 'earth', stage: 3, voidFoe: false, want: 'earth' },
  { name: 'air', stage: 4, voidFoe: false, want: 'air' },
  { name: 'Void over a fire draw', stage: 1, voidFoe: true, want: 'void' },
  { name: 'Void over a water draw', stage: 2, voidFoe: true, want: 'void' },
];

const heroFor = (want: Element): Element => (want === 'fire' ? 'water' : 'fire');

function fightView(hero: Element, voidFoe: boolean): { view: RenderView; setStage: (s: number) => void } {
  const arcade = { stage: 0 };
  const view = {
    heroElement: () => hero,
    arcade: () => arcade,
    forEachCharacter: (visit: (c: RenderCharacter) => void) => {
      visit({ element: hero } as RenderCharacter);
      if (voidFoe) visit({ element: 'void' } as RenderCharacter);
    },
  } as unknown as RenderView;
  return { view, setStage: (s) => { arcade.stage = s; } };
}

/** A scene that records the tints of the live particle emitters. */
function ambientScene(): { scene: Phaser.Scene; tints: () => unknown[] } {
  const live = new Set<{ tint: unknown }>();
  const scene = {
    textures: { exists: (k: string) => !k.startsWith('bg:'), createCanvas: () => null },
    add: {
      particles: (_x: number, _y: number, _tex: string, cfg: { tint: unknown }) => {
        const e = { tint: cfg.tint };
        live.add(e);
        const proxy = { setDepth: () => proxy, start: () => undefined, destroy: () => { live.delete(e); }, getAliveParticleCount: () => 0 };
        return proxy;
      },
    },
  } as unknown as Phaser.Scene;
  return { scene, tints: () => [...live].map((e) => e.tint) };
}

const tintsOf = (e: Element): unknown[] => AMBIENT_LAYERS[e].map((l) => [...l.tint]);

function audioHost(): never {
  const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
  const node = (): object => ({ connect: () => undefined, disconnect: () => undefined, frequency: param, gain: param, start: () => undefined, stop: () => undefined });
  return { audio: { ctx: { currentTime: 0, createGain: node, createOscillator: node }, buses: { music: {} }, muted: false, isUnlocked: true } } as never;
}

describe('arcade stage ambient particles follow the stage on screen', () => {
  for (const s of STAGES) {
    it(`${s.name}: the stage's particles`, () => {
      const f = fightView(heroFor(s.want), s.voidFoe);
      const a = ambientScene();
      const stage = mountStage(a.scene, f.view, true);
      stage.ambient?.update(false);
      expect(a.tints()).toEqual([]); // the sim has not drawn the stage yet
      f.setStage(s.stage);
      stage.ambient?.update(false);
      expect(a.tints()).toEqual(tintsOf(s.want));
    });
  }

  it('a stage swapped mid-fight leaves nothing of the old particles', () => {
    const f = fightView('fire', false);
    const a = ambientScene();
    const stage = mountStage(a.scene, f.view, true);
    for (const [kind, want] of [[2, 'water'], [3, 'earth'], [4, 'air'], [1, 'fire']] as const) {
      f.setStage(kind);
      stage.ambient?.update(false);
      expect(a.tints()).toEqual(tintsOf(want));
    }
  });
});

describe('arcade stage music follows the stage on screen', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  const spies = (): { started: string[]; live: Set<StageMusicPlayer> } => {
    const started: string[] = [];
    const live = new Set<StageMusicPlayer>();
    vi.spyOn(StageMusicPlayer.prototype, 'start').mockImplementation(function (this: StageMusicPlayer) { started.push(this.element); live.add(this); });
    vi.spyOn(StageMusicPlayer.prototype, 'tick').mockImplementation(() => undefined);
    vi.spyOn(StageMusicPlayer.prototype, 'dispose').mockImplementation(function (this: StageMusicPlayer) { live.delete(this); });
    return { started, live };
  };

  for (const s of STAGES) {
    it(`${s.name}: the stage's score`, () => {
      const m = spies();
      const f = fightView(heroFor(s.want), s.voidFoe);
      const music = mountStageMusic(audioHost(), f.view, []);
      music?.tick();
      expect(m.started).toEqual([]); // no score of the hero's element while the stage is unknown
      f.setStage(s.stage);
      music?.tick();
      music?.tick();
      expect(m.started).toEqual([s.want]);
    });
  }

  it('a stage swap changes the score and only one plays', () => {
    const m = spies();
    const f = fightView('fire', false);
    const cleanups: (() => void)[] = [];
    const music = mountStageMusic(audioHost(), f.view, cleanups);
    for (const kind of [2, 2, 4]) {
      f.setStage(kind);
      music?.tick();
    }
    expect(m.started).toEqual(['water', 'air']);
    expect(m.live.size).toBe(1);
    cleanups[0]?.();
    expect(m.live.size).toBe(0);
  });
});

describe('the Void arena is not spoken of as an element stage', () => {
  const lines = (voidFoe: boolean, stage: number): string[] => {
    const boss = { id: 1, team: 1, flags: 0, x: 0, y: 0, w: 80, h: 80, element: 'void' } as RenderCharacter;
    const t = mount(voidFoe ? { stage: 0, others: [boss] } : { stage: 0 });
    t.feed(101, [ev(SimEventKind.terrainChanged, 101, { stage, count: 2 })]);
    t.feed(140, [ev(SimEventKind.terrainSwap, 140, { stage: (stage % 4) + 1, ticks: 30 })]);
    t.feed(171, [ev(SimEventKind.terrainChanged, 171, { stage: (stage % 4) + 1, count: 2 })]);
    return t.lines.map((l) => l.text);
  };

  for (const [stage, first, next] of [[1, 'fire', 'water'], [2, 'water', 'earth'], [3, 'earth', 'air'], [4, 'air', 'fire']] as const) {
    it(`${first}: the element stage is named`, () => {
      expect(lines(false, stage)).toEqual([`The stage is ${first}.`, `The stage will turn to ${next}.`, `The stage turns to ${next}.`]);
    });
    it(`the Void over a ${first} draw: only the patches are named`, () => {
      expect(lines(true, stage)).toEqual([`The Void's patches are ${first}.`, `The Void's patches will turn to ${next}.`, `The Void's patches turn to ${next}.`]);
    });
  }
});
