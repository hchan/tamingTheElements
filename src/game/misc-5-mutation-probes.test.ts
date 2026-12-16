import { describe, expect, it } from 'vitest';
import type { BoardState } from '../core';
import { BoardKeys } from './app/board-held';
import { actionFromKey, actionFromPad, DirRepeat, REPEAT_MS } from './app/board-keys';
import { dirFromAxes, dirFromPad } from './app/board-cursor';
import { boardSplitFlash, SPLIT_FLASH_MS } from './app/board-split-flash';
import { POWER_BANNER_MS, powerBannerFrame, powerBannerSide, powerBannerText } from './app/board-power-banner';
import { boardMenuOption } from './app/board-menu-option';
import { chatKeyOpens, chatVisibleIn, isPickState } from './app/online-chat-model';
import { PING_FAIR_MAX, PING_NEAR_MAX, pingBucket, pingHintFromRtt } from './app/lobby-ping';
import { scaleAmount, scalingPermille } from './app/mode-scaling';
import { leadAbilityNames } from './app/lead-names';
import { dailyBestLine, saveDailyResult } from './app/daily-best-line';

/** Cases added after hand mutations of these helpers stayed green (ideas/done/mutation-probe-game-dirs-5-1216.md). */
describe('board-held probes', () => {
  it('a repeated down of a held key is one press; blur drops held and pressed', () => {
    const k = new BoardKeys();
    k.down('A');
    k.down('A');
    expect(k.drain()).toEqual(['A']);
    expect(k.drain()).toEqual([]);
    k.down('B');
    k.blur();
    expect(k.held.size).toBe(0);
    expect(k.drain()).toEqual([]);
  });
});

describe('board-keys probes', () => {
  it('maps keys and pad buttons, and unknown ones to undefined', () => {
    expect(actionFromKey('NumpadEnter')).toBe('confirm');
    expect(actionFromKey('Escape')).toBe('cancel');
    expect(actionFromKey('KeyR')).toBe('reach');
    expect(actionFromKey('Backspace')).toBe('concede');
    expect(actionFromKey('toString')).toBeUndefined();
    expect(actionFromPad(3)).toBe('reach');
    expect(actionFromPad(8)).toBe('concede');
    expect(actionFromPad(2)).toBeUndefined();
  });
  it('repeats exactly at the interval, not before', () => {
    const r = new DirRepeat();
    expect(r.update('n', 0)).toBe('n');
    expect(r.update('n', REPEAT_MS - 1)).toBeUndefined();
    expect(r.update('n', REPEAT_MS)).toBe('n');
    expect(r.update('n', REPEAT_MS * 2 - 1)).toBeUndefined();
    expect(r.update('e', REPEAT_MS * 2 - 1)).toBe('e');
    expect(r.update(undefined, 1)).toBeUndefined();
    expect(r.update('e', 2)).toBe('e');
  });
});

describe('board-cursor axis probes', () => {
  it('maps signs to all eight dirs and centre to none', () => {
    expect(dirFromAxes(0, 0)).toBeUndefined();
    expect(dirFromAxes(5, -5)).toBe('ne');
    expect(dirFromAxes(-1, 1)).toBe('sw');
    expect(dirFromAxes(-1, -1)).toBe('nw');
    expect(dirFromAxes(0, 1)).toBe('s');
  });
  it('the pad dead zone includes exactly the threshold', () => {
    expect(dirFromPad(0.5, 0)).toBe('e');
    expect(dirFromPad(0.49, 0)).toBeUndefined();
    expect(dirFromPad(0, -0.5)).toBe('n');
    expect(dirFromPad(0.3, 0, 0.3)).toBe('e');
  });
});

describe('board-split-flash probes', () => {
  it('is live from 0 up to but excluding the duration', () => {
    expect(boardSplitFlash(0, 100, 50, 'inner' as never, false)?.alpha).toBeCloseTo(0.8);
    expect(boardSplitFlash(SPLIT_FLASH_MS - 1, 100, 50, 'inner' as never, false)).toBeDefined();
    expect(boardSplitFlash(SPLIT_FLASH_MS, 100, 50, 'inner' as never, false)).toBeUndefined();
    expect(boardSplitFlash(-1, 100, 50, 'inner' as never, false)).toBeUndefined();
  });
  it('fades linearly, reduced motion is static, halves leave a gap', () => {
    expect(boardSplitFlash(SPLIT_FLASH_MS / 2, 100, 50, 'inner' as never, false)?.alpha).toBeCloseTo(0.4);
    expect(boardSplitFlash(SPLIT_FLASH_MS / 2, 100, 50, 'inner' as never, true)?.alpha).toBe(0.5);
    const f = boardSplitFlash(0, 100, 50, 'inner' as never, false);
    expect(f?.rects[0]).toMatchObject({ x: 0, w: 48, h: 50 });
    expect(f?.rects[1]).toMatchObject({ x: 52, w: 48, h: 50, color: 0x101820 });
  });
});

describe('board-power-banner probes', () => {
  const pt = (x: number) => ({ x, y: 0, element: 'fire' as never });
  const piece = (x: number, side: 0 | 1, hp = 5) => ({ x, y: 0, side, hp }) as unknown as BoardState['pieces'][number];
  const six = [0, 1, 2, 3, 4, 5].map(pt);
  it('needs all six held by one side, alive', () => {
    expect(powerBannerSide(undefined, [])).toBeUndefined();
    expect(powerBannerSide(six, six.map((p) => piece(p.x, 1)))).toBe(1);
    expect(powerBannerSide(six, six.map((p) => piece(p.x, 0)))).toBe(0);
    expect(powerBannerSide(six, six.map((p, i) => piece(p.x, i < 5 ? 0 : 1)))).toBeUndefined();
    expect(powerBannerSide(six, six.map((p, i) => piece(p.x, 0, i === 0 ? 0 : 5)))).toBeUndefined();
    expect(powerBannerSide([...six, pt(6)], [...six, pt(6)].map((p) => piece(p.x, 0)))).toBeUndefined();
  });
  it('text names the side', () => {
    expect(powerBannerText(0)).toMatch(/^Player one/);
    expect(powerBannerText(1)).toMatch(/^Player two/);
  });
  it('holds full alpha, fades over the last half second, ends at the duration', () => {
    expect(powerBannerFrame(POWER_BANNER_MS - 500, 0, 80, 80, false)?.alpha).toBeCloseTo(0.9);
    expect(powerBannerFrame(POWER_BANNER_MS - 250, 0, 80, 80, false)?.alpha).toBeCloseTo(0.45);
    expect(powerBannerFrame(POWER_BANNER_MS - 250, 0, 80, 80, true)?.alpha).toBe(0.9);
    expect(powerBannerFrame(0, 0, 80, 80, false)?.rect).toEqual({ x: 0, y: 26, w: 80, h: 10 });
    expect(powerBannerFrame(POWER_BANNER_MS, 0, 80, 80, false)).toBeUndefined();
    expect(powerBannerFrame(-1, 0, 80, 80, false)).toBeUndefined();
  });
});

describe('board-menu-option probes', () => {
  it('is null when off and carries the per-screen line when on', () => {
    expect(boardMenuOption({ boardMenu: false }, 'tour')).toBeNull();
    expect(boardMenuOption({ boardMenu: true }, 'tour')?.sub).toBe('Play the tour as turns on a board');
    expect(boardMenuOption({ boardMenu: true }, 'versus')?.sub).toMatch(/^Move heroes/);
  });
});

describe('online-chat-model probes', () => {
  it('shows in pick and match states only', () => {
    expect(isPickState('matched')).toBe(true);
    expect(isPickState('checking')).toBe(true);
    expect(isPickState('playing')).toBe(false);
    expect(chatVisibleIn('playing')).toBe(true);
    expect(chatVisibleIn('ended')).toBe(true);
    expect(chatVisibleIn('waiting-pick')).toBe(true);
    expect(chatVisibleIn('searching' as never)).toBe(false);
  });
  it('T opens in any visible state, Enter only in a match', () => {
    expect(chatKeyOpens('matched', { key: 't', code: 'KeyT' })).toBe(true);
    expect(chatKeyOpens('matched', { key: 'Enter' })).toBe(false);
    expect(chatKeyOpens('ended', { key: 'Enter' })).toBe(true);
    expect(chatKeyOpens('searching' as never, { key: 't', code: 'KeyT' })).toBe(false);
  });
});

describe('lobby-ping probes', () => {
  it('rounds rtt up to 10 ms units, clamps to 1..255, rejects non-positive', () => {
    expect(pingHintFromRtt(undefined)).toBe(0);
    expect(pingHintFromRtt(0)).toBe(0);
    expect(pingHintFromRtt(-5)).toBe(0);
    expect(pingHintFromRtt(NaN)).toBe(0);
    expect(pingHintFromRtt(1)).toBe(1);
    expect(pingHintFromRtt(11)).toBe(2);
    expect(pingHintFromRtt(9999)).toBe(255);
  });
  it('buckets at the near and fair edges', () => {
    expect(pingBucket(0)).toBe('');
    expect(pingBucket(1)).toBe('Near');
    expect(pingBucket(PING_NEAR_MAX)).toBe('Near');
    expect(pingBucket(PING_NEAR_MAX + 1)).toBe('Fair');
    expect(pingBucket(PING_FAIR_MAX)).toBe('Fair');
    expect(pingBucket(PING_FAIR_MAX + 1)).toBe('Far');
  });
});

describe('mode-scaling probes', () => {
  it('floors, and treats zero, negative and non-finite as 0', () => {
    expect(scaleAmount('versus', 'damage', 7)).toBe(7);
    expect(scaleAmount('worldTour', 'heal', 1)).toBe(1);
    expect(scaleAmount('versus', 'damage', 0)).toBe(0);
    expect(scaleAmount('versus', 'damage', -3)).toBe(0);
    expect(scaleAmount('versus', 'damage', Infinity)).toBe(0);
    expect(scalingPermille('worldTour', 'damage')).toBe(1000);
  });
});

describe('lead-names probes', () => {
  it('unknown hero is undefined, a known one has two non-empty names', () => {
    expect(leadAbilityNames('nobody')).toBeUndefined();
    const n = leadAbilityNames('fiara');
    expect(n).toHaveLength(2);
    expect(n?.[0]).not.toBe(n?.[1]);
  });
});

describe('daily-best-line probes', () => {
  const mem = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  };
  it('bad date is undefined, no result says so, a saved result is shown', () => {
    const s = mem();
    expect(dailyBestLine('nope', s)).toBeUndefined();
    expect(dailyBestLine('2026-12-16', s)).toBe('No result yet today.');
    const line = saveDailyResult('2026-12-16', { won: true, timeSec: 42 }, s);
    expect(line).not.toBe('No result yet today.');
    expect(line).toContain('42');
    expect(dailyBestLine('2026-12-16', s)).toBe(line);
  });
});
