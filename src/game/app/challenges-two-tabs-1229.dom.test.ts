// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { recordClimbRung } from '../platform/climb-record';
import { recordDailyResult } from '../platform/daily-challenge-record';
import { recordSurvivalWins } from '../platform/survival-best';
import { ladderSeason } from './tour-challenges';
import { browserTourStorage } from './tour-store';
import { tourScreen } from './tour';

/** A second tab plays while this one sits on the Challenges card. */
const NOW = Date.parse('2026-12-29T12:00:00Z');
const rigs: Array<{ unmount: () => void }> = [];

beforeEach(() => { localStorage.clear(); });
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  localStorage.clear();
});

const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const otherTabWrote = (key: string): void => { window.dispatchEvent(new StorageEvent('storage', { key })); };

describe('Challenges card while another tab plays', () => {
  it('shows the rung, streak and daily best as stored, keeping the focus', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7, now: () => NOW });
    screen.mount(host);
    rigs.push(screen);
    $('#tourChallenges').click();
    const card = $('#tourChallengesCard');
    $('#tourLadder').focus();
    expect(card.textContent).toContain('Rung 1 of 20');

    recordClimbRung(ladderSeason('2026-12-29'), 7, localStorage);
    otherTabWrote('tte.climb');
    recordSurvivalWins(4, localStorage);
    otherTabWrote('tte.survivalBest');
    recordDailyResult('2026-12-29', { won: true, timeSec: 31 }, localStorage);
    otherTabWrote('tte.dailyChallengeBest');

    expect(card.isConnected).toBe(true);
    expect(card.textContent).toContain('Rung 7 of 20, You up');
    expect(card.textContent).toContain('Best: 4 wins');
    expect(card.textContent).toContain('Victory in 31s');
    expect(document.activeElement?.id).toBe('tourLadder');
  });
});
