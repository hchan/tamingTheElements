import { Cmd, SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it, vi } from 'vitest';
import { CANVAS_LABEL, labelCanvas } from '../a11y/canvas-label';
import { hitRate } from '../audio/hit-variety';
import { heroCueOf, heroOfSprite, heroTune, HERO_VOICES } from '../audio/hero-voice';
import { cueFor } from '../audio/sound-map';
import { whiteNoise } from '../audio/white-noise';
import { ARCADE_PAD, commandFromPad, DEFAULT_PAD, pauseEdge, stickCommand, type PadSnapshot } from './gamepad';
import { createStickFlick } from './stick-flick';

// Gaps found by hand mutation (mutation-probe-hud-input-3-1216): each case was red with the named mutation.
const ev = (kind: number, extra: Record<string, number> = {}): SimEvent => ({ kind, tick: 0, ...extra }) as SimEvent;
const pad = (pressed: number[], over: Partial<PadSnapshot> = {}): PadSnapshot =>
  ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: pressed.includes(i), value: 0 })), ...over });

describe('stick-flick', () => {
  it('a push exactly at the deadzone is not out (strict greater-than)', () => {
    expect(createStickFlick(0.4).update(0.4, 0)).toBe(false);
    expect(createStickFlick(0.4).update(0, -0.4)).toBe(false);
  });
  it('either axis alone fires', () => {
    expect(createStickFlick().update(0.9, 0)).toBe(true);
    expect(createStickFlick().update(0, 0.9)).toBe(true);
    expect(createStickFlick().update(-0.9, 0)).toBe(true);
  });
  it('fires once per flick and re-arms after the stick returns inside', () => {
    const f = createStickFlick();
    expect([f.update(1, 0), f.update(1, 0), f.update(0, 0), f.update(1, 0)]).toEqual([true, false, false, true]);
  });
});

describe('gamepad', () => {
  it('stickCommand: a value exactly at the deadzone is ignored, diagonals set two bits', () => {
    expect(stickCommand(0.4, -0.4, 0.4)).toBe(0);
    expect(stickCommand(-0.4, 0.4, 0.4)).toBe(0);
    expect(stickCommand(-0.5, 0.5, 0.4)).toBe(Cmd.left | Cmd.down);
    expect(stickCommand(0.5, -0.5, 0.4)).toBe(Cmd.right | Cmd.up);
  });
  it('an analog trigger counts only above 0.5', () => {
    const at = (v: number): PadSnapshot => pad([], { buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: false, value: i === 7 ? v : 0 })) });
    expect(commandFromPad(at(0.5), true)).toBe(0);
    expect(commandFromPad(at(0.6), true)).toBe(Cmd.swap4);
  });
  it('Y capture is dropped when not capturable in Classic but kept for Arcade Trap', () => {
    expect(commandFromPad(pad([3]), false)).toBe(0);
    expect(commandFromPad(pad([3]), true)).toBe(Cmd.capture);
    expect(commandFromPad(pad([3]), false, ARCADE_PAD)).toBe(Cmd.trap);
  });
  it('a disconnected or missing pad sends nothing and never pauses', () => {
    expect(commandFromPad(pad([0], { connected: false }), true)).toBe(0);
    expect(commandFromPad(null, true)).toBe(0);
    expect(pauseEdge(false, pad([9], { connected: false }))).toEqual({ pressed: false, down: false });
    expect(pauseEdge(false, null)).toEqual({ pressed: false, down: false });
  });
  it('pauseEdge fires only on the up-to-down frame', () => {
    expect(pauseEdge(false, pad([9]))).toEqual({ pressed: true, down: true });
    expect(pauseEdge(true, pad([9]))).toEqual({ pressed: false, down: true });
    expect(pauseEdge(true, pad([]))).toEqual({ pressed: false, down: false });
    expect(pauseEdge(false, pad([0]), { ...DEFAULT_PAD, pauseButton: 0 }).pressed).toBe(true);
  });
});

describe('hit-variety', () => {
  it('rate falls with damage, clamped to 0..200 and a missing amount counts as 0', () => {
    expect(hitRate(0, 4)).toBeCloseTo(1.15, 6);
    expect(hitRate(undefined, 4)).toBeCloseTo(1.15, 6);
    expect(hitRate(200, 4)).toBeCloseTo(0.85, 6);
    expect(hitRate(900, 4)).toBeCloseTo(0.85, 6);
    expect(hitRate(-50, 4)).toBeCloseTo(1.15, 6);
  });
  it('the 5-step cycle wraps for negative and non-finite n', () => {
    expect(hitRate(0, 1) - hitRate(0, 2)).toBeCloseTo(0.04, 6);
    expect(hitRate(0, -1)).toBeCloseTo(hitRate(0, 4), 6);
    expect(hitRate(0, 5)).toBeCloseTo(hitRate(0, 0), 6);
    expect(hitRate(0, Number.NaN)).toBeCloseTo(hitRate(0, 0), 6);
  });
});

describe('sound-map', () => {
  it('match end: winner 0 is victory, any other winner is death; both duck', () => {
    expect(cueFor(ev(SimEventKind.matchEnded, { winner: 0 }))).toMatchObject({ id: 'victory', duck: true });
    expect(cueFor(ev(SimEventKind.matchEnded, { winner: 1 }))).toMatchObject({ id: 'death', duck: true });
  });
  it('damage and swap do not duck the music; capture does', () => {
    expect(cueFor(ev(SimEventKind.damage))?.duck).toBe(false);
    expect(cueFor(ev(SimEventKind.swapped))?.duck).toBe(false);
    expect(cueFor(ev(SimEventKind.captured))?.duck).toBe(true);
    expect(cueFor(ev(SimEventKind.superStarted))).toMatchObject({ id: 'whoosh', bus: 'sfx' });
  });
});

describe('white-noise', () => {
  it('half a second long, within [-1, 1) and not constant', () => {
    const data = new Float32Array(100);
    const buf = whiteNoise({ sampleRate: 200, createBuffer: (_c, len) => { expect(len).toBe(100); return { getChannelData: () => data }; } });
    expect(buf).toBeTruthy();
    expect(Math.max(...data)).toBeLessThan(1);
    expect(Math.min(...data)).toBeGreaterThanOrEqual(-1);
    expect(new Set(data).size).toBeGreaterThan(1);
  });
});

describe('white-noise cap', () => {
  it('a Math.random just under 1 never writes exactly 1.0', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(1 - 2 ** -53);
    const data = new Float32Array(4);
    whiteNoise({ sampleRate: 8, createBuffer: () => ({ getChannelData: () => data }) });
    spy.mockRestore();
    expect(Math.max(...data)).toBeLessThan(1);
  });
});

describe('canvas-label', () => {
  it('gives an img role and the label; null is a no-op', () => {
    const attrs: Record<string, string> = {};
    labelCanvas({ setAttribute: (k: string, v: string) => { attrs[k] = v; } } as unknown as HTMLCanvasElement);
    expect(attrs).toEqual({ role: 'img', 'aria-label': CANVAS_LABEL });
    expect(() => { labelCanvas(null); }).not.toThrow();
  });
});

describe('hero-voice', () => {
  it('a KO tune is the hero row bent by 0.6 / 0.7 / 2.5; other cues use the row; unknown hero is undefined', () => {
    const t = HERO_VOICES['pax'] ?? { pitch: 0, filter: 0, decay: 0 };
    expect(heroTune('pax', 'hurt')).toEqual(t);
    expect(heroTune('pax', 'tagIn')).toEqual(t);
    const ko = heroTune('pax', 'ko') ?? { pitch: -1, filter: -1, decay: -1 };
    expect([ko.pitch, ko.filter, ko.decay]).toEqual([t.pitch * 0.6, t.filter * 0.7, t.decay * 2.5]);
    expect(heroTune('nobody', 'ko')).toBeUndefined();
  });
  it('heroOfSprite is undefined for an unknown sprite', () => {
    expect(heroOfSprite('no-such-sprite')).toBeUndefined();
  });
  it('heroCueOf maps events to cues, uses the right field and drops unresolved heroes', () => {
    const who = { ofEntity: (n: number) => (n === 3 ? 'pax' : undefined), ofTeam: (n: number) => (n === 1 ? 'echo' : undefined) };
    expect(heroCueOf(ev(SimEventKind.hitConfirmed, { target: 3 }), who)).toEqual({ hero: 'pax', cue: 'hurt' });
    expect(heroCueOf(ev(SimEventKind.tagIn, { to: 3 }), who)).toEqual({ hero: 'pax', cue: 'tagIn' });
    expect(heroCueOf(ev(SimEventKind.ko, { team: 1 }), who)).toEqual({ hero: 'echo', cue: 'ko' });
    expect(heroCueOf(ev(SimEventKind.ko, { team: 3 }), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.hitConfirmed), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.damage), who)).toBeUndefined();
  });
});
