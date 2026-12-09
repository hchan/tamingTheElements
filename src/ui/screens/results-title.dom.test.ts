// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchReport } from '@core/menu-index';
import { defeatScreen, setPendingResult, victoryScreen } from './results';
import { RESULTS_PLAYER_TITLE_ID, RESULTS_RANK_TITLE_ID, resultsRankRow, resultsTitleRow } from './results-title';
import type { Screen } from './screen';

const report = { victory: true, xp: null, captured: [] } as unknown as MatchReport;

let screen: Screen | undefined;
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  setPendingResult(null);
  document.body.replaceChildren();
});

function mountWith(chapter: number, make: () => Screen, ladder?: { season: string; rating: number }): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  setPendingResult({ report, chapter, objectivesMet: false, ladder });
  screen = make();
  screen.mount(root);
  return root;
}

describe('resultsTitleRow', () => {
  it('shows the earned title and is absent before chapter 1', () => {
    expect(resultsTitleRow(3)?.textContent).toBe('Title: Tide Caller');
    expect(resultsTitleRow(0)).toBeNull();
    expect(resultsTitleRow(5)?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('World Tour results title', () => {
  it('shows the title on the victory screen', () => {
    const root = mountWith(3, victoryScreen);
    expect(root.querySelector(`#${RESULTS_PLAYER_TITLE_ID}`)?.textContent).toBe('Title: Tide Caller');
  });
  it('shows the title on the defeat screen', () => {
    const root = mountWith(2, defeatScreen);
    expect(root.querySelector(`#${RESULTS_PLAYER_TITLE_ID}`)?.textContent).toBe('Title: Spark Tamer');
  });
  it('omits the row when no result is pending', () => {
    const root = document.createElement('div');
    document.body.append(root);
    screen = victoryScreen();
    screen.mount(root);
    expect(root.querySelector(`#${RESULTS_PLAYER_TITLE_ID}`)).toBeNull();
  });
});

describe('results rank title', () => {
  it('maps a seasoned rating and hides it while the season is empty', () => {
    expect(resultsRankRow({ season: '2026-S4', rating: 1720 })?.textContent).toBe('Rank: Gale Rider');
    expect(resultsRankRow({ season: '', rating: 1720 })).toBeNull();
    expect(resultsRankRow({ season: '2026-S4', rating: 1950 })?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('shows on victory and defeat screens only with a season', () => {
    const seasoned = { season: '2026-S4', rating: 1720 };
    expect(mountWith(3, victoryScreen, seasoned).querySelector(`#${RESULTS_RANK_TITLE_ID}`)?.textContent).toBe('Rank: Gale Rider');
    screen?.unmount();
    expect(mountWith(3, defeatScreen, seasoned).querySelector(`#${RESULTS_RANK_TITLE_ID}`)?.textContent).toBe('Rank: Gale Rider');
    screen?.unmount();
    expect(mountWith(3, victoryScreen, { season: '', rating: 1720 }).querySelector(`#${RESULTS_RANK_TITLE_ID}`)).toBeNull();
  });
});
