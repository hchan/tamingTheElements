import { describe, expect, it } from 'vitest';
import { SimEventKind } from '@core/index';
import { addArcadeLayer, arcadeAudioState } from './arcade-audio';
import { BEAT_DUCK_MS, SUPER_DUCK_MS } from './arcade-cues';
import { AudioManager, DUCK_GAIN, DUCK_MS } from './audio-manager';
import { ev, fakeCtx, setup } from './arcade-audio-testkit';

describe('low-life heartbeat', () => {
  const oscs = (s: ReturnType<typeof setup>): number => s.nodes.filter((n) => n.kind === 'osc').length;

  it('beats (two voices) on a consumed tick while the hero is in the red, at a gap that shrinks with life', () => {
    const s = setup({ life: 0.2 });
    s.audio.consume([]);
    expect(oscs(s)).toBe(2);
    s.ctx.currentTime = 0.1;
    s.audio.consume([]);
    expect(oscs(s)).toBe(2);
    s.ctx.currentTime = 1;
    s.audio.consume([]);
    expect(oscs(s)).toBe(4);
    s.dispose();
  });

  it('is silent at healthy life, with no life left, while muted or hidden', () => {
    for (const o of [{ life: 0.6 }, { life: 0 }, { life: 0.1, muted: true }]) {
      const s = setup(o);
      s.audio.consume([]);
      expect(oscs(s), JSON.stringify(o)).toBe(0);
      s.dispose();
    }
    const h = setup({ life: 0.1 });
    h.hide(true);
    h.audio.consume([]);
    expect(oscs(h)).toBe(0);
    h.dispose();
  });

  it('defaults to no heartbeat when no life reader is given', () => {
    const { ctx } = fakeCtx();
    const audio = new AudioManager({ ctx, buffers: new Map() });
    void audio.unlock();
    const dispose = addArcadeLayer(audio, () => false);
    audio.consume([]);
    expect(arcadeAudioState(audio).played).toBe(0);
    dispose();
  });
});

describe('music ducking', () => {
  const at = (s: ReturnType<typeof setup>, ms: number): number => {
    s.ctx.currentTime = ms / 1000;
    s.audio.consume([]);
    return s.audio.buses.music.gain.value;
  };

  it('holds the dip through the whole super cut-in, then returns', () => {
    const s = setup();
    s.audio.consume([ev(SimEventKind.superStarted, { caster: 2 })]);
    expect(s.audio.buses.music.gain.value).toBe(DUCK_GAIN);
    expect(at(s, SUPER_DUCK_MS - 1)).toBe(DUCK_GAIN);
    expect(SUPER_DUCK_MS).toBeGreaterThan(DUCK_MS);
    expect(at(s, SUPER_DUCK_MS + 1)).toBe(1);
    s.dispose();
  });

  it('dips under each low-life heartbeat and recovers between beats', () => {
    const s = setup({ life: 0.2 });
    expect(at(s, 0)).toBe(DUCK_GAIN);
    expect(at(s, BEAT_DUCK_MS + 1)).toBe(1);
    expect(at(s, 1000)).toBe(DUCK_GAIN);
    expect(at(s, 1000 + BEAT_DUCK_MS + 1)).toBe(1);
    s.dispose();
  });

  it('does not dip at healthy life, and the music slider scales the dip and the recovery', () => {
    const h = setup({ life: 0.9 });
    expect(at(h, 0)).toBe(1);
    h.dispose();
    const s = setup();
    s.audio.setBusVolume('music', 0.5);
    s.audio.consume([ev(SimEventKind.superStarted, { caster: 2 })]);
    expect(s.audio.buses.music.gain.value).toBeCloseTo(0.5 * DUCK_GAIN);
    expect(at(s, SUPER_DUCK_MS + 1)).toBe(0.5);
    s.dispose();
  });
});

describe('sudden-death sting', () => {
  it('plays its own sting for the sudden-death round start (3 layers) and the round cue otherwise (2 layers)', () => {
    const count = (sudden: boolean): number => {
      const s = setup({ sudden });
      const before = s.nodes.length;
      s.audio.consume([ev(SimEventKind.roundStarted, { round: 3 }, 1)]);
      expect(arcadeAudioState(s.audio).played).toBe(1);
      const made = s.nodes.length - before;
      s.dispose();
      return made;
    };
    expect(count(true)).toBeGreaterThan(count(false));
  });
});

describe('reload chime', () => {
  const oscs = (s: ReturnType<typeof setup>): number => s.nodes.filter((n) => n.kind === 'osc').length;
  const cast = (team: number, element = 1) => ev(SimEventKind.elementalCast, { team, element, cleared: 0 }, 10);

  it('chimes (two voices) once when the player elemental cooldown has run, after the cast cue', () => {
    let tick = 10;
    const s = setup({ tick: () => tick });
    s.audio.consume([cast(0)]);
    const afterCast = oscs(s);
    tick = 10 + 1749;
    s.audio.consume([]);
    expect(oscs(s)).toBe(afterCast);
    tick = 10 + 1750;
    s.audio.consume([]);
    expect(oscs(s)).toBe(afterCast + 2);
    tick = 5000;
    s.audio.consume([]);
    expect(oscs(s)).toBe(afterCast + 2);
    s.dispose();
  });

  it('is silent for the opponent, a new round, mute and a hidden tab', () => {
    let tick = 10;
    const s = setup({ tick: () => tick });
    s.audio.consume([cast(1)]);
    const base = oscs(s);
    tick = 3000;
    s.audio.consume([]);
    expect(oscs(s)).toBe(base);
    s.audio.consume([cast(0, 2)]);
    s.audio.consume([ev(SimEventKind.roundStarted, { round: 2 }, 20)]);
    const afterRound = oscs(s);
    tick = 9000;
    s.audio.consume([]);
    expect(oscs(s)).toBe(afterRound);
    s.audio.consume([cast(0, 2)]);
    s.hide(true);
    const hiddenBase = oscs(s);
    tick = 12000;
    s.audio.consume([]);
    expect(oscs(s)).toBe(hiddenBase);
    s.dispose();
    const m = setup({ muted: true, tick: () => tick });
    m.audio.consume([cast(0)]);
    tick = 2000;
    m.audio.consume([]);
    expect(oscs(m)).toBe(0);
    m.dispose();
  });
});
