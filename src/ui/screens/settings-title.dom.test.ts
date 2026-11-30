// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { settingsScreen } from './settings';
import { settingsRankRow, settingsTitleRow } from './settings-title';
import type { Screen } from './screen';

const storeFor = (chapter: number, ladder = newEmptyState().ladder): SaveStore => {
  const st = { ...newEmptyState(), chapter, ladder };
  return {
    load: () => Promise.resolve({ ok: true as const, value: st }),
    save: (s) => Promise.resolve({ ok: true as const, value: s }),
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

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
    screen = settingsScreen(storeFor(3));
    screen.mount(root);
    await flush();
    expect(root.querySelector('#settingsPlayerTitle')?.textContent).toBe('Title: Tide Caller');
  });
});

describe('Settings rank title', () => {
  it('maps a seasoned rating to a title and hides it while the season is empty', () => {
    expect(settingsRankRow({ season: '2026-S4', rating: 1650 })?.textContent).toBe('Rank: Tide Caller');
    expect(settingsRankRow({ season: '', rating: 1650 })).toBeNull();
    expect(settingsRankRow({ season: '2026-S4', rating: 1500 })).toBeNull();
    expect(settingsRankRow({ season: '2026-S4', rating: 1950 })?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('shows the rank on the screen only for a seasoned ladder', async () => {
    for (const [season, expected] of [['2026-S4', 'Rank: Tide Caller'], ['', undefined]] as const) {
      const root = document.createElement('div');
      document.body.append(root);
      screen = settingsScreen(storeFor(3, { season, rating: 1650, wins: 1, losses: 0 }));
      screen.mount(root);
      await flush();
      expect(root.querySelector('#settingsRankTitle')?.textContent).toBe(expected);
      screen.unmount();
      root.remove();
    }
  });
});
