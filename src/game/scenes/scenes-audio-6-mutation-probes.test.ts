import { DEFAULT_SIM_FLAGS, SimEventKind, characterId, type MatchSetup, type RenderView, type SimEvent } from '@core/index';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadyChimeThrottle } from '../audio/cast-sounds';
import { heroCueOf, heroTune, playHeroCue, type HeroResolver, type HeroSynth } from '../audio/hero-voice';

vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));
const playSfx = vi.fn();
vi.mock('../audio/sfx', () => ({ playSfx: (...a: unknown[]): void => { playSfx(...a); } }));
vi.mock('../hud/cleanse-clock', () => ({ cleanseClockOf: () => ({ consume: vi.fn() }) }));

import { feedCcDr, feedCleanse, feedMotion } from './arena-feeds';
import { demoMatch, playbackFrame, syncArcadeBg } from './arena-logic';

// Cases added after hand mutations of arena-logic, arena-feeds, cast-sounds and hero-voice stayed green (mutation-probe-scenes-audio-6-1216).
const asEvent = (v: unknown): SimEvent => v as SimEvent;

describe('arena-logic mutation probes', () => {
  it('playbackFrame runs one tick for a speed below 1 that is not the 0.5 slow mode', () => {
    expect(playbackFrame(0, false).ticks).toBe(1);
    expect(playbackFrame(0.25, true)).toEqual({ slowFrame: true, ticks: 1 });
  });

  it('demoMatch keeps the second opponent hero of the base when the foe replaces the first', () => {
    const base = {
      flags: DEFAULT_SIM_FLAGS,
      p1: [{ character: characterId('curomo'), xp: 0 }, { character: characterId('fiara'), xp: 0 }],
      p2: [{ character: characterId('pax'), xp: 0 }, { character: characterId('cyclonius'), xp: 0 }],
    } as unknown as MatchSetup;
    const m = demoMatch(base, null, false, 'rokcore');
    expect(m.p2.map((s) => s.character)).toEqual([characterId('rokcore'), characterId('cyclonius')]);
  });

  describe('syncArcadeBg only touches the image when something changes', () => {
    const mk = (visible: boolean, key: string) => ({ visible, texture: { key }, setTexture: vi.fn(), setVisible: vi.fn() });
    const tex = { exists: () => true };
    it('leaves an image that already shows the stage backdrop alone', () => {
      const img = mk(true, 'bg:air');
      syncArcadeBg(img, 4, 'fire', tex);
      expect(img.setTexture).not.toHaveBeenCalled();
      expect(img.setVisible).not.toHaveBeenCalled();
    });
    it('swaps the texture and shows a hidden image', () => {
      const img = mk(false, 'bg:fire');
      syncArcadeBg(img, 4, 'fire', tex);
      expect(img.setTexture).toHaveBeenCalledWith('bg:air');
      expect(img.setVisible).toHaveBeenCalledWith(true);
    });
    it('does not re-hide an image that is already hidden', () => {
      const img = mk(false, 'bg:fire');
      syncArcadeBg(img, 0, 'fire', tex);
      expect(img.setVisible).not.toHaveBeenCalled();
    });
  });
});

describe('arena-feeds mutation probes', () => {
  beforeEach(() => { playSfx.mockClear(); });

  it('feedMotion clears the ramps only on a round start', () => {
    const m = { clear: vi.fn(), consume: vi.fn() };
    feedMotion(m as never, [asEvent({ kind: SimEventKind.ko })]);
    expect(m.clear).not.toHaveBeenCalled();
    expect(m.consume).toHaveBeenCalledTimes(1);
  });

  it('feedCcDr resets on a round start without also forwarding that event', () => {
    const t = { reset: vi.fn(), onEvent: vi.fn() };
    feedCcDr(t as never, [asEvent({ kind: SimEventKind.roundStarted })]);
    expect(t.reset).toHaveBeenCalledTimes(1);
    expect(t.onEvent).not.toHaveBeenCalled();
    const other = asEvent({ kind: SimEventKind.ko });
    feedCcDr(t as never, [other]);
    expect(t.onEvent).toHaveBeenCalledWith(other);
    expect(t.reset).toHaveBeenCalledTimes(1);
  });

  it('feedCleanse plays the void cleanse cue when no hero matches the source', () => {
    const view = { tick: 1, forEachCharacter: (f: (c: unknown) => void) => { f({ id: 5, element: 'fire' }); } } as unknown as RenderView;
    feedCleanse(view, [asEvent({ kind: SimEventKind.cleanse, sourceId: 9 })], true, undefined, undefined);
    expect(playSfx).toHaveBeenCalledWith('cleanse', 'void');
  });
});

describe('cast-sounds mutation probes', () => {
  it('ReadyChimeThrottle holds a gap of exactly 25 ticks between chimes of one slot', () => {
    const t = new ReadyChimeThrottle();
    t.update('a', 0, 0);
    t.update('a', 10, 1);
    expect(t.update('a', 10, 10)).toBe(true);
    t.update('a', 34, 11);
    expect(t.update('a', 34, 34)).toBe(false); // 24 ticks after the last chime: held
    t.update('a', 60, 35);
    expect(t.update('a', 60, 60)).toBe(true); // 26 ticks after the last chime
    t.update('a', 85, 61);
    expect(t.update('a', 85, 85)).toBe(true); // exactly 25 ticks: allowed
  });

  it('a new ready tick equal to the current tick is already fired, so it stays silent', () => {
    const t = new ReadyChimeThrottle();
    t.update('a', 0, 0);
    expect(t.update('a', 40, 40)).toBe(false);
    expect(t.update('a', 40, 41)).toBe(false);
  });
});

describe('hero-voice mutation probes', () => {
  it('a KO bends pitch, filter and decay by exactly 0.6, 0.7 and 2.5', () => {
    expect(heroTune('curomo', 'ko')).toEqual({ pitch: 0.6, filter: 0.7, decay: 2.5 });
    expect(heroTune('curomo', 'hurt')).toEqual({ pitch: 1, filter: 1, decay: 1 });
  });

  it('plays hurt and KO on the hit voice and a tag-in on the cast voice', () => {
    const kinds: string[] = [];
    const synth: HeroSynth = { play: (kind) => { kinds.push(kind); return true; } };
    for (const cue of ['hurt', 'ko', 'tagIn'] as const) playHeroCue(synth, 'curomo', cue, 0.5);
    expect(kinds).toEqual(["hit", "hit", "cast"]);
  });

  it('asks the resolver for -1 when the event carries no target, team or destination', () => {
    const ofEntity = vi.fn(() => undefined);
    const ofTeam = vi.fn(() => undefined);
    const who: HeroResolver = { ofEntity, ofTeam };
    heroCueOf(asEvent({ kind: SimEventKind.hitConfirmed }), who);
    heroCueOf(asEvent({ kind: SimEventKind.ko }), who);
    heroCueOf(asEvent({ kind: SimEventKind.tagIn }), who);
    expect(ofEntity.mock.calls).toEqual([[-1], [-1]]);
    expect(ofTeam.mock.calls).toEqual([[-1]]);
  });
});
