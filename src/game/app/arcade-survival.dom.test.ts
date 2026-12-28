// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { arcadeRacesFor, DEFAULT_PICK } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { beginSurvival, survivalBestCaption, survivalPick, survivalStep, type SurvivalCtx, type SurvivalDeps } from './arcade-survival';

const memStore = (init?: string) => {
  const m = new Map<string, string>(init === undefined ? [] : [['tte.survivalBest', init]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const deps = (seed: number | null, store = memStore()): SurvivalDeps => ({ flags: { ...DEFAULT_UI_FLAGS, seed }, now: () => 12345, survivalStore: store });
const races = arcadeRacesFor('');
const hero = races[0] as CharacterId;
const res = (outcome: 'win' | 'loss', lifePm?: number): ArcadeResult => ({ outcome, pick: DEFAULT_PICK, ...(lifePm === undefined ? {} : { lifePm }) }) as ArcadeResult;

describe('survivalBestCaption', () => {
  it('is empty without a streak and pluralises', () => {
    expect(survivalBestCaption(0)).toBeUndefined();
    expect(survivalBestCaption(1)).toBe('Best: 1 win');
    expect(survivalBestCaption(3)).toBe('Best: 3 wins');
  });
});

describe('beginSurvival', () => {
  it('rejects a hero that is not on offer', () => {
    expect(beginSurvival(deps(1), { ...DEFAULT_PICK, player: 'nobody' as CharacterId })).toBeUndefined();
  });
  it('starts round 1 with a seed-fixed lineup that never has the player as foe', () => {
    const a = beginSurvival(deps(7), { ...DEFAULT_PICK, player: hero });
    const b = beginSurvival(deps(7), { ...DEFAULT_PICK, player: hero });
    expect(a?.run).toEqual({ round: 1, wins: 0, over: false });
    expect(a?.foes).toEqual(b?.foes);
    expect(a?.foes).toHaveLength(200);
    expect(a?.foes.includes(races.indexOf(hero))).toBe(false);
    expect(beginSurvival(deps(8), { ...DEFAULT_PICK, player: hero })?.foes).not.toEqual(a?.foes);
  });
  it('falls back to the clock when there is no seed', () => {
    const a = beginSurvival(deps(null), { ...DEFAULT_PICK, player: hero });
    expect(a?.foes).toEqual(beginSurvival(deps(12345), { ...DEFAULT_PICK, player: hero })?.foes);
  });
});

describe('survivalPick', () => {
  const ctx = (round: number, lifePm?: number): SurvivalCtx => ({ player: hero, stage: 'fire', races, foes: [1, 2, 3], run: { round, wins: round - 1, over: false, ...(lifePm === undefined ? {} : { lifePm }) } });
  it('picks that round foe (wrapping) at that round level', () => {
    expect(survivalPick(ctx(1))).toEqual({ player: hero, enemy: races[1], level: 'easy', stage: 'fire' });
    expect(survivalPick(ctx(4)).enemy).toBe(races[1]);
    expect(survivalPick(ctx(16)).level).toBe('normal');
    expect(survivalPick(ctx(36)).level).toBe('hard');
  });
  it('carries life and omits an absent stage', () => {
    expect(survivalPick(ctx(2, 400)).lifePm).toBe(400);
    expect('stage' in survivalPick({ ...ctx(1), stage: undefined })).toBe(false);
  });
});

describe('survivalStep', () => {
  const start = (): SurvivalCtx => beginSurvival(deps(3), { ...DEFAULT_PICK, player: hero }) as SurvivalCtx;
  it('advances on a win with carried life and already stores the streak, so leaving mid-run keeps it', () => {
    const store = memStore();
    const s = survivalStep(deps(3, store), start(), res('win', 500));
    expect(s.next?.run).toEqual({ round: 2, wins: 1, over: false, lifePm: 500 });
    expect(s.line).toBe('');
    expect(store.getItem('tte.survivalBest')).toBe('1');
  });
  it('ends on a loss: share line, new-best note, stored streak', () => {
    const store = memStore();
    let ctx = start();
    ctx = survivalStep(deps(3, store), ctx, res('win')).next as SurvivalCtx;
    ctx = survivalStep(deps(3, store), ctx, res('win')).next as SurvivalCtx;
    const end = survivalStep(deps(3, store), ctx, res('loss'));
    expect(end.next).toBeUndefined();
    expect(end.line).toBe('Survival: 2 wins');
    expect(end.note).toBe('New best!');
    expect(store.getItem('tte.survivalBest')).toBe('2');
  });
  it('keeps a higher stored best and reports it', () => {
    const store = memStore('5');
    const end = survivalStep(deps(3, store), start(), res('loss'));
    expect(end.line).toBe('Survival: 0 wins');
    expect(end.note).toBe('Best: 5 wins');
    expect(store.getItem('tte.survivalBest')).toBe('5');
  });
  it('claims no new best when another tab stored a longer streak during the run', () => {
    const store = memStore();
    const ctx = survivalStep(deps(3, store), start(), res('win')).next as SurvivalCtx;
    store.setItem('tte.survivalBest', '10'); // the other tab
    expect(survivalStep(deps(3, store), ctx, res('loss')).note).toBe('Best: 10 wins');
  });
  it('has no note for a 0-win first run', () => {
    expect(survivalStep(deps(3), start(), res('loss')).note).toBeUndefined();
  });
});
