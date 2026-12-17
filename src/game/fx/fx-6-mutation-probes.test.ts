import { describe, expect, it } from 'vitest';
import { hex, rgbCsv, rgbaCss } from './color-css';
import { cap, mmss, percentWords, plural } from '../platform/text';
import { GAME_SPEEDS, effectiveGameSpeed, readGameSpeed, speedMultiplier, writeGameSpeed } from '../platform/game-speed-setting';
import { readDamageNumbers, writeDamageNumbers } from '../platform/damage-numbers-setting';
import { readVolumes, writeVolume } from '../platform/volume-setting';
import { hitRate } from '../audio/hit-variety';
import { NOISE, WAVES, whiteNoise } from '../audio/white-noise';

const mem = (init: Record<string, string> = {}): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; m: Record<string, string> } => {
  const m = { ...init };
  return { getItem: (k) => m[k] ?? null, setItem: (k, v) => void (m[k] = v), m };
};

describe('fx-6 mutation probes: color-css', () => {
  it('hex masks to 24 bits and pads to six digits', () => {
    expect(hex(0xff)).toBe('#0000ff');
    expect(hex(0x1abcdef)).toBe('#abcdef');
    expect(hex(-1)).toBe('#ffffff');
  });
  it('rgbCsv splits channels in r,g,b order', () => {
    expect(rgbCsv(0x123456)).toBe('18,52,86');
    expect(rgbaCss(0x010203, 0.5)).toBe('rgba(1,2,3,0.5)');
  });
});

describe('fx-6 mutation probes: text', () => {
  it('cap and plural', () => {
    expect(cap('snag')).toBe('Snag');
    expect(cap('')).toBe('');
    expect(plural(1, 'snag')).toBe('1 snag');
    expect(plural(0, 'snag')).toBe('0 snags');
    expect(plural(2, 'snag')).toBe('2 snags');
  });
  it('percentWords rounds and zeroes non-finite', () => {
    expect(percentWords(40.5)).toBe('41 percent');
    expect(percentWords(40.4)).toBe('40 percent');
    expect(percentWords(Infinity)).toBe('0 percent');
  });
  it('mmss floors, clamps and pads', () => {
    expect(mmss(7.9)).toBe('0:07');
    expect(mmss(65)).toBe('1:05');
    expect(mmss(720)).toBe('12:00');
    expect(mmss(-5)).toBe('0:00');
    expect(mmss(NaN)).toBe('0:00');
  });
});

describe('fx-6 mutation probes: game speed', () => {
  it('multipliers and online/replay override', () => {
    expect(GAME_SPEEDS.map((s) => s.multiplier)).toEqual([1, 1.25, 1.5]);
    expect(speedMultiplier('turbo')).toBe(1.5);
    expect(effectiveGameSpeed('turbo', { online: false, replay: false })).toBe(1.5);
    expect(effectiveGameSpeed('turbo', { online: true, replay: false })).toBe(1);
    expect(effectiveGameSpeed('turbo', { online: false, replay: true })).toBe(1);
  });
  it('read rejects unknown values, write persists', () => {
    expect(readGameSpeed(mem({ 'tte.gameSpeed': 'warp' }))).toBe('normal');
    const s = mem();
    writeGameSpeed('fast', s);
    expect(s.m['tte.gameSpeed']).toBe('fast');
    expect(readGameSpeed(s)).toBe('fast');
    expect(readGameSpeed({ getItem: () => { throw new Error('x'); } })).toBe('normal');
  });
});

describe('fx-6 mutation probes: damage numbers and volumes', () => {
  it('only off hides damage numbers', () => {
    expect(readDamageNumbers(mem({ 'tte.damageNumbers': 'off' }))).toBe(false);
    expect(readDamageNumbers(mem({ 'tte.damageNumbers': 'junk' }))).toBe(true);
    expect(readDamageNumbers(undefined)).toBe(true);
    const s = mem();
    writeDamageNumbers(false, s);
    expect(s.m['tte.damageNumbers']).toBe('off');
    writeDamageNumbers(true, s);
    expect(s.m['tte.damageNumbers']).toBe('on');
  });
  it('volumes clamp per bus and keep the other bus', () => {
    const s = mem();
    expect(writeVolume('music', 5, s)).toEqual({ music: 1, sfx: 1 });
    expect(writeVolume('sfx', -3, s)).toEqual({ music: 1, sfx: 0 });
    expect(writeVolume('music', 0.25, s)).toEqual({ music: 0.25, sfx: 0 });
    expect(readVolumes(mem({ 'tte.volumes': '{"music":0.5,"sfx":"x"}' }))).toEqual({ music: 0.5, sfx: 1 });
    expect(readVolumes(mem({ 'tte.volumes': '{"music":9,"sfx":-1}' }))).toEqual({ music: 1, sfx: 0 });
  });
});

describe('fx-6 mutation probes: audio', () => {
  it('hitRate falls with damage and cycles in five steps', () => {
    expect(hitRate(0, 2)).toBeCloseTo(1.15 - 0.02, 10);
    expect(hitRate(200, 2)).toBeCloseTo(0.85 - 0.02, 10);
    expect(hitRate(999, 2)).toBeCloseTo(hitRate(200, 2), 10);
    expect(hitRate(-50, 2)).toBeCloseTo(hitRate(0, 2), 10);
    expect([0, 1, 2, 3, 4].map((n) => hitRate(0, n) - 1.15)).toEqual([-0.04, 0.02, -0.02, 0.04, 0].map((v) => expect.closeTo(v, 10) as unknown as number));
    expect(hitRate(0, 5)).toBeCloseTo(hitRate(0, 0), 10);
    expect(hitRate(0, -1)).toBeCloseTo(hitRate(0, 4), 10);
  });
  it('whiteNoise fills half a second, within [-1, 1)', () => {
    const d = new Float32Array(100);
    let args: number[] = [];
    const made = { getChannelData: () => d };
    const buf = whiteNoise({
      sampleRate: 100,
      createBuffer: (c, l, r) => ((args = [c, l, r]), made),
    });
    expect(buf).toBe(made);
    expect(args).toEqual([1, 50, 100]);
    expect(WAVES).toHaveLength(NOISE);
  });
});
