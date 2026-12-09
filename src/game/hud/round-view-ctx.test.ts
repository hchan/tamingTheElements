import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { newCtx, type Ctx, type RoundPrefs } from './round-view-ctx';

const arena = { tag: 'arena' } as unknown as Phaser.Scene;
const hud = { tag: 'hud' } as unknown as Phaser.Scene;
const view = { tag: 'view' } as unknown as RenderView;
const prefs = (): RoundPrefs => ({ reduceMotion: false, highContrast: false });
const results = { tag: 'results' } as unknown as Ctx['results'];

const make = (): Ctx => newCtx(arena, hud, view, prefs, undefined, results);

describe('newCtx', () => {
  it('keeps the given references', () => {
    const fighters = {} as NonNullable<Ctx['fighters']>;
    const c = newCtx(arena, hud, view, prefs, fighters, results);
    expect(c.arena).toBe(arena);
    expect(c.hud).toBe(hud);
    expect(c.view).toBe(view);
    expect(c.prefs).toBe(prefs);
    expect(c.fighters).toBe(fighters);
    expect(c.results).toBe(results);
    expect(make().fighters).toBeUndefined();
  });

  it('starts with the documented defaults', () => {
    const c = make();
    expect(c.banner).toEqual({ main: '', sub: '', from: 0, until: 0, reduced: false, hc: false });
    expect(c.parts).toBeUndefined();
    expect([c.cardEnd, c.settleAt, c.fightDropped]).toEqual([-1, -1, -1]);
    expect([c.fightOverSent, c.settledSent]).toEqual([false, false]);
    expect([c.clear, c.scale, c.shownSize]).toEqual([1, 1, 1]);
    expect(c.fighterBoxes).toEqual([]);
    expect(c.cardStrips).toEqual([]);
    expect(c.strips).toEqual([]);
    expect(c.cardBandKeys).toEqual(['', '']);
    expect(c.cardState).toEqual({ alpha: 0, offset: 0 });
    expect(c.cardNames).toEqual(['', '']);
    expect(c.cardColors).toEqual(['#e8dcc0', '#e8dcc0']);
    expect(c.shownWon).toEqual([-1, -1]);
    expect([c.shownHalo, c.cardsFor, c.bandCore]).toEqual([-1, -1, 0]);
    expect([c.shownBand, c.shownTimer, c.shownCue, c.shownColor]).toEqual(['', '', '', '']);
  });

  it('shares no mutable object or array between two calls', () => {
    const a = make();
    const b = make();
    for (const k of ['banner', 'fighterBoxes', 'cardStrips', 'cardBandKeys', 'cardState', 'cardNames', 'cardColors', 'strips', 'shownWon'] as const) {
      expect(a[k], k).not.toBe(b[k]);
    }
    a.fighterBoxes.push({} as never);
    a.cardNames[0] = 'x';
    a.shownWon[1] = 3;
    a.banner.main = 'FIGHT!';
    expect(b.fighterBoxes).toEqual([]);
    expect(b.cardNames).toEqual(['', '']);
    expect(b.shownWon).toEqual([-1, -1]);
    expect(b.banner.main).toBe('');
  });

  it('does not alias the pair tuples within one ctx', () => {
    const c = make();
    expect(c.cardColors).not.toBe(c.cardNames);
    expect(c.cardBandKeys).not.toBe(c.cardNames);
  });
});
