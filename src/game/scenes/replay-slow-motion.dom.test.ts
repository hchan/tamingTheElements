// @vitest-environment happy-dom
import { DEFAULT_SIM_FLAGS, RandomBot, ReplayRecorder, SIM_VERSION, characterId, collectCommands, createMatch, setupFromHeader, step, type MatchSetup, type ReplayFile } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { CharacterView } from '../views/character-view';
import { Arena } from './Arena';
import { fakePhaser } from './fake-arena-phaser-testkit';
import type { PlaybackControls, PlaybackSpeed } from './launch';

/** A real sim fight between two random players, recorded. */
function recordFight(ticks: number): ReplayFile {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x5eed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('lavax'), xp: 20 }], p2: [{ character: characterId('pax'), xp: 20 }],
  };
  const world = createMatch(setup);
  const recorder = new ReplayRecorder(setup);
  const bots = [new RandomBot('random0'), new RandomBot('random1')] as const;
  for (let t = 0; t < ticks; t++) {
    const cmds = collectCommands(world, bots);
    recorder.record(world, cmds);
    step(world, cmds);
  }
  return recorder.finish(world);
}

const replay = recordFight(600);
const FRAME_MS = 1000 / 60;

interface Drawn {
  /** The moment in fight time (tick plus fraction) the frame shows. */
  readonly at: number;
  /** Per fighter id: the drawn x, and how far the sim moved it on its newest tick. */
  readonly x: ReadonlyMap<number, { readonly x: number; readonly moved: number }>;
}

/** The real Arena playing the recorded fight on a 60 Hz screen. */
async function watch(speed: PlaybackSpeed, frames: number): Promise<Drawn[]> {
  let now = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const fake = fakePhaser();
  const loop = { get now() { return now; }, delta: FRAME_MS };
  const arena = new Arena();
  const world = fake.world as unknown as { game: object };
  Object.assign(arena, fake.world, { game: { ...world.game, loop } });
  let controls: PlaybackControls | undefined;
  arena.init({ setup: setupFromHeader(replay.header), playback: { replay, onStatus: () => undefined, attach: (c) => { controls = c; } } });
  arena.create();
  await vi.dynamicImportSettled();
  controls?.setSpeed(speed);
  const drawn: Drawn[] = [];
  let xs = new Map<number, { x: number; moved: number }>();
  let at = 0;
  const apply = vi.spyOn(CharacterView.prototype, 'apply').mockImplementation((c, tick, alpha, _live, _tint, pos = alpha) => {
    xs.set(c.id, { x: c.px + (c.x - c.px) * pos, moved: c.x - c.px });
    at = tick + alpha;
  });
  for (let i = 0; i < frames; i++) {
    now += FRAME_MS;
    xs = new Map();
    arena.update();
    drawn.push({ at, x: xs });
  }
  apply.mockRestore();
  clock.mockRestore();
  fake.events.emit('shutdown');
  return drawn;
}

describe('a replay watched in slow motion', () => {
  it.each([0.5, 1] as const)('at %sx the drawn fight only moves forward', async (speed) => {
    const drawn = (await watch(speed, 400)).slice(20);
    let back = 0;
    let walked = 0;
    drawn.slice(1).forEach((frame, i) => {
      const before = drawn[i] as Drawn;
      if (frame.at < before.at - 1e-6) back++;
      for (const [id, f] of frame.x) {
        const was = before.x.get(id);
        // A fighter walking one way (not a teleport): its picture must not step the other way.
        if (!was || f.moved === 0 || Math.sign(was.moved) !== Math.sign(f.moved) || Math.abs(f.x - was.x) > 40) continue;
        walked++;
        if (Math.sign(f.x - was.x) === -Math.sign(f.moved)) back++;
      }
    });
    expect(walked).toBeGreaterThan(50);
    expect(back).toBe(0);
  });
});
