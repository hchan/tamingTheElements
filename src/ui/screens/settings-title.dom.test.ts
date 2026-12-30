// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { settingsScreen } from './settings';
import { settingsRankRow, settingsRatingRow, settingsTitleRow } from './settings-title';
import { nextRatingStep } from './titles';
import type { Screen } from './screen';
import { fakeStore, flush } from './settings-kit';

let screen: Screen | undefined;
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
});

describe('settingsTitleRow', () => {
  it('shows the earned title for the chapter', () => {
    expect(settingsTitleRow(1)?.textContent).toBe('Title: Wanderer');
    expect(settingsTitleRow(3)?.textContent).toBe('Title: Tide Caller');
    expect(settingsTitleRow(9)?.textContent).toBe('Title: Elemental Master');
  });
  it('is absent before the first chapter and avoids retired words', () => {
    expect(settingsTitleRow(0)).toBeNull();
    expect(settingsTitleRow(5)?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('Settings screen title', () => {
  it('shows the title of the saved chapter', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    screen = settingsScreen(fakeStore({ ...newEmptyState(), chapter: 3 }));
    screen.mount(root);
    await flush();
    expect(root.querySelector('#settingsPlayerTitle')?.textContent).toBe('Title: Tide Caller');
  });
});

describe('Settings tour title', () => {
  it('keeps showing the World Tour title after the victory card is gone', async () => {
    for (const [tourClears, expected] of [
      [0, undefined],
      [1, 'Tour: Tour Finisher'],
      [3, 'Tour: Tour Veteran'],
    ] as const) {
      const root = document.createElement('div');
      document.body.append(root);
      // A player who only plays the World Tour: no story chapter, no online rating.
      screen = settingsScreen(fakeStore({ ...newEmptyState(), tourClears }));
      screen.mount(root);
      await flush();
      expect(root.querySelector('#settingsTourTitle')?.textContent).toBe(expected);
      screen.unmount();
      root.remove();
    }
  });
});

describe('Settings rating detail', () => {
  it('builds the full line, drops next rank at the top and hides without a season', () => {
    const row = settingsRatingRow({ season: '2026-S4', rating: 1516, wins: 3, losses: 1 });
    expect(row?.id).toBe('settingsRatingRow');
    expect(row?.textContent).toBe(
      'Online rating 1516, 3 wins, 1 loss, season 2026-S4, next rank Tide Caller at 1600',
    );
    const top = settingsRatingRow({
      season: '2026-S4',
      rating: 1900,
      wins: 0,
      losses: 2,
    })?.textContent;
    expect(top).toBe('Online rating 1900, 0 wins, 2 losses, season 2026-S4');
    expect(top).not.toMatch(/classic|arcade|ruleset|capture|next rank/i);
    expect(settingsRatingRow({ season: '', rating: 1516, wins: 3, losses: 1 })).toBeNull();
  });
  it('finds the next rating step', () => {
    expect(nextRatingStep(1500)).toEqual({ at: 1501, title: 'Spark Tamer' });
    expect(nextRatingStep(1900)).toBeNull();
    expect(nextRatingStep(Number.NaN)).toBeNull();
  });
});

describe('Settings rank title', () => {
  it('maps a seasoned rating to a title and hides it while the season is empty', () => {
    expect(settingsRankRow({ season: '2026-S4', rating: 1650 })?.textContent).toBe(
      'Rank: Tide Caller',
    );
    expect(settingsRankRow({ season: '', rating: 1650 })).toBeNull();
    expect(settingsRankRow({ season: '2026-S4', rating: 1500 })).toBeNull();
    expect(settingsRankRow({ season: '2026-S4', rating: 1950 })?.textContent).not.toMatch(
      /classic|arcade|ruleset|capture/i,
    );
  });
  it('shows the rank on the screen only for a seasoned ladder', async () => {
    for (const [season, expected] of [
      ['2026-S4', 'Rank: Tide Caller'],
      ['', undefined],
    ] as const) {
      const root = document.createElement('div');
      document.body.append(root);
      screen = settingsScreen(
        fakeStore({
          ...newEmptyState(),
          chapter: 3,
          ladder: { season, rating: 1650, wins: 1, losses: 0 },
        }),
      );
      screen.mount(root);
      await flush();
      expect(root.querySelector('#settingsRankTitle')?.textContent).toBe(expected);
      screen.unmount();
      root.remove();
    }
  });
});
