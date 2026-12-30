import {
  ARCADE_E, ArcadeE, Cmd, DEFAULT_SIM_FLAGS, RandomBot, ROUND_INTRO_TICKS, RoundPhase, SIM_VERSION, SimEventKind,
  characterId, collectCommands, createMatch, createRenderView, step,
} from '@core/index';
import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { arcadeAudioState, mountArcadeAudio } from '../audio/arcade-audio';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { AudioManager } from '../audio/audio-manager';
import { CastDetector } from '../audio/cast-sounds';
import { playCasts } from './arena-feeds';

vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../audio/sfx', () => ({ playSfx: () => undefined }));

describe('"ready again" sounds once the round is over', () => {
  it('plays the ability chime in fights only (real matches, the Arena\'s own feed)', () => {
    const heard = { fight: 0, over: 0 };
    for (let seed = 1; seed <= 8; seed++) {
      const world = createMatch(arcadeSetup(DEFAULT_PICK, seed, false));
      const view = createRenderView(world);
      const agents = [new RandomBot('p1'), new RandomBot('p2')] as const;
      const casts = new CastDetector();
      const audio = { playSfx: () => undefined, abilityReady: () => { heard[view.arcade()?.phase === RoundPhase.fight ? 'fight' : 'over']++; } };
      for (let i = 0; i < 40000; i++) {
        const events = step(world, collectCommands(world, agents));
        playCasts(casts, { audio } as never, view, events);
        if (events.some((e) => e.kind === SimEventKind.matchEnded)) break;
      }
    }
    expect(heard.fight).toBeGreaterThan(0);
    expect(heard.over).toBe(0);
  });

  it('does not play the element reload chime for a lock that runs out after the K.O.', () => {
    vi.stubGlobal('document', { hidden: false });
    const world = createMatch({
      simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
    const view = createRenderView(world);
    const { ctx } = fakeCtx();
    const audio = new AudioManager({ ctx, buffers: new Map() });
    void audio.unlock();
    const held = { audio, dispose: () => undefined };
    const events = { once() { return this; }, off() { return this; } };
    mountArcadeAudio({ events, audio: held } as unknown as Phaser.Scene & { audio: typeof held }, held,
      undefined, undefined, view, undefined, undefined, undefined, false, false, false, false, () => view.tick);
    const cast = step(world, [Cmd.elemental, 0]);
    audio.consume(cast);
    const id = cast.find((e) => e.kind === SimEventKind.elementalCast)?.sourceId ?? -1;
    expect(id).toBeGreaterThanOrEqual(0);
    const readyAt = world.state.arcade[id * ARCADE_E + ArcadeE.elemReadyAt] ?? 0;
    while ((view.gameClock?.tick ?? 0) < readyAt - 10) audio.consume(step(world, [0, 0]));
    world.state.hp[view.arcade()?.active(1) ?? -1] = 0;
    let chimes = 0;
    for (let i = 0; i < 600; i++) {
      const batch = step(world, [0, 0]);
      const before = arcadeAudioState(audio).played;
      audio.consume(batch);
      chimes += batch.length === 0 ? arcadeAudioState(audio).played - before : 0;
      (ctx as { currentTime: number }).currentTime += 0.02;
    }
    expect(view.gameClock?.tick ?? 0).toBeGreaterThan(readyAt);
    expect(chimes).toBe(0);
    vi.unstubAllGlobals();
  });
});
