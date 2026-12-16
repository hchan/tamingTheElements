import { describe, expect, it } from 'vitest';
import type { SimEvent } from '@core/index';
import { ELEMENTAL_DAMAGE_PM, ELEMENTAL_TICKS } from '@core/lazy-index';
import { elementalEffect, secs } from '../platform/ability-text';
import { ELEMENT_IDLE_DEFAULTS, idleLookOf } from '../platform/idle-look';
import { cap, mmss, percentWords, plural } from '../platform/text';
import { linkLine, linkQuality, medianRtt, STALL_MIN_UPDATES } from './link-quality';
import { clientBatchEvery, driverLimits, startInputDelay } from './online-tuning';
import { PlayOnce } from './play-once';

const ev = (tick: number, sourceId: number, kind: number, seq: number): SimEvent => ({ tick, sourceId, kind, seq }) as unknown as SimEvent;

describe('mutation probes: link-quality', () => {
  it('medianRtt takes the lower middle, sorted numerically', () => {
    expect(medianRtt([])).toBeUndefined();
    expect(medianRtt([300, 20])).toBe(20);
    expect(medianRtt([9, 100, 20])).toBe(20);
    expect(medianRtt([10, 2, 30, 4])).toBe(4);
  });
  it('grades are inclusive at the rtt and stall thresholds', () => {
    expect(linkQuality(99)).toBe('good');
    expect(linkQuality(100)).toBe('fair');
    expect(linkQuality(199)).toBe('fair');
    expect(linkQuality(200)).toBe('poor');
    expect(linkQuality(10, { updates: 1000, stalls: 10 })).toBe('fair');
    expect(linkQuality(10, { updates: 1000, stalls: 9 })).toBe('good');
    expect(linkQuality(10, { updates: 1000, stalls: 50 })).toBe('poor');
    expect(linkQuality(10, { updates: 1000, stalls: 49 })).toBe('fair');
  });
  it('stalls count only from STALL_MIN_UPDATES updates', () => {
    expect(linkQuality(10, { updates: STALL_MIN_UPDATES - 1, stalls: STALL_MIN_UPDATES - 1 })).toBe('good');
    expect(linkQuality(10, { updates: STALL_MIN_UPDATES, stalls: STALL_MIN_UPDATES })).toBe('poor');
  });
  it('linkLine rounds, and shows measuring for bad values', () => {
    expect(linkLine(48.6)).toBe('Link: good, 49 ms');
    expect(linkLine(0)).toBe('Link: measuring...');
    expect(linkLine(-5)).toBe('Link: measuring...');
    expect(linkLine(Infinity)).toBe('Link: measuring...');
    expect(linkLine(NaN)).toBe('Link: measuring...');
    expect(linkLine(undefined)).toBe('Link: measuring...');
  });
});

describe('mutation probes: online-tuning', () => {
  it('caps the relay suggestion but never raises a lower one', () => {
    expect(clientBatchEvery(3)).toBe(2);
    expect(clientBatchEvery(1)).toBe(1);
    expect(startInputDelay(4)).toBe(3);
    expect(startInputDelay(2)).toBe(2);
  });
  it('driverLimits is empty offline and 1000 ms / 50 steps online', () => {
    expect(driverLimits(false)).toEqual({});
    expect(driverLimits(true)).toEqual({ maxFrameMs: 1000, maxStepsPerFrame: 50 });
  });
});

describe('mutation probes: PlayOnce', () => {
  it('a repeat needs the same source, kind and seq at the same tick', () => {
    const p = new PlayOnce();
    expect(p.fresh([ev(5, 1, 2, 3)])).toHaveLength(1);
    expect(p.fresh([ev(5, 9, 2, 3), ev(5, 1, 9, 3), ev(5, 1, 2, 9), ev(6, 1, 2, 3)])).toHaveLength(4);
    expect(p.fresh([ev(5, 1, 2, 3)])).toHaveLength(0);
  });
  it('forgets ticks older than keep, but not exactly keep old', () => {
    const p = new PlayOnce(4);
    p.fresh([ev(10, 1, 1, 1), ev(14, 1, 1, 1)]);
    expect(p.fresh([ev(10, 1, 1, 1)])).toHaveLength(0);
    p.fresh([ev(15, 1, 1, 1)]);
    expect(p.fresh([ev(10, 1, 1, 1)])).toHaveLength(1);
  });
  it('returns the input array itself when nothing repeats, and keeps first-seen order on partial repeats', () => {
    const p = new PlayOnce();
    const a = [ev(1, 1, 1, 1)];
    expect(p.fresh(a)).toBe(a);
    const b = [ev(1, 1, 1, 1), ev(1, 2, 2, 2), ev(1, 3, 3, 3)];
    expect(p.fresh(b).map((e) => e.sourceId)).toEqual([2, 3]);
  });
});

describe('mutation probes: platform text', () => {
  it('cap upper-cases only the first character', () => {
    expect(cap('aBc')).toBe('ABc');
    expect(cap('')).toBe('');
  });
  it('plural drops the s only for exactly 1', () => {
    expect(plural(1, 'snag')).toBe('1 snag');
    expect(plural(0, 'snag')).toBe('0 snags');
    expect(plural(2, 'snag')).toBe('2 snags');
  });
  it('percentWords rounds and zeroes non-finite', () => {
    expect(percentWords(40.6)).toBe('41 percent');
    expect(percentWords(NaN)).toBe('0 percent');
    expect(percentWords(Infinity)).toBe('0 percent');
  });
  it('mmss floors, clamps at 0 and pads seconds', () => {
    expect(mmss(7.9)).toBe('0:07');
    expect(mmss(65)).toBe('1:05');
    expect(mmss(720)).toBe('12:00');
    expect(mmss(-3)).toBe('0:00');
    expect(mmss(NaN)).toBe('0:00');
  });
});

describe('mutation probes: ability-text and idle-look', () => {
  it('secs is 50 ticks per second, one decimal', () => {
    expect(secs(50)).toBe('1 s');
    expect(secs(75)).toBe('1.5 s');
    expect(secs(1)).toBe('0 s');
    expect(secs(8)).toBe('0.2 s');
  });
  it('elementalEffect states the percent from the core table and the duration', () => {
    const t = secs(ELEMENTAL_TICKS);
    expect(elementalEffect('fire')).toBe(`${String(Math.abs(Math.round((ELEMENTAL_DAMAGE_PM - 1000) / 10)))}% more damage dealt for ${t}.`);
    expect(elementalEffect('water')).toBe('Instantly ends your roots and slows.');
    expect(elementalEffect('earth')).toContain('less damage taken');
    expect(elementalEffect('air')).toContain('faster walking');
  });
  it('idleLookOf falls back own row, element default, then none', () => {
    expect(idleLookOf('fiara', 'water').signature).toBe('emberCrown');
    expect(idleLookOf('unknownHero', 'earth')).toBe(ELEMENT_IDLE_DEFAULTS.earth);
    expect(idleLookOf('unknownHero', 'toString').element).toBe('none');
    expect(idleLookOf('constructor', 'fire')).toBe(ELEMENT_IDLE_DEFAULTS.fire);
  });
});
