// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { mainMenuScreen } from './main-menu';
import { helpScreen } from './help';
import { tourPickView } from './tour';
import { levelFromXp, newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result } from '../../game/platform/storage/save-store';
import { defeatScreen, setPendingResult, victoryScreen } from './results';
import { objectivesScreen } from './objectives';
import { garrisonScreen } from './garrison';
import { fakeStore, useSettingsHarness } from './settings-kit';

const sh = useSettingsHarness();

afterEach(() => {
  document.body.replaceChildren();
});

/** Accessible name of a button: aria-label, aria-labelledby targets, else text content. */
function nameOf(b: Element): string {
  const label = b.getAttribute('aria-label')?.trim();
  if (label) return label;
  const ids = (b.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
  const by = ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
  if (by) return by;
  return b.textContent.trim();
}

function unnamed(root: Element, selector = 'button'): string[] {
  const buttons = [...root.querySelectorAll(selector)];
  expect(buttons.length).toBeGreaterThan(0);
  return buttons.filter((b) => nameOf(b) === '').map((b) => b.outerHTML.slice(0, 120));
}

describe('every screen button has an accessible name', () => {
  it('main menu', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    mainMenuScreen({ load: () => null, navigate: () => undefined })(null).mount(host);
    await vi.waitFor(() => { expect(host.querySelectorAll('button').length).toBe(5); });
    expect(unnamed(host)).toEqual([]);
  });

  it('settings', async () => {
    await sh.mountWith(fakeStore());
    await vi.waitFor(() => { expect((sh.form() as HTMLFormElement | null)?.tagName).toBe('FORM'); });
    expect(unnamed(sh.form())).toEqual([]);
  });

  it('help', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    helpScreen().mount(host);
    await vi.waitFor(() => { expect(host.querySelectorAll('button').length).toBeGreaterThan(0); });
    expect(unnamed(host)).toEqual([]);
  });

  it('pick (World Tour hero pick)', async () => {
    const races = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
    const page = tourPickView({ races, current: ['sindarosa', 'rokcore', 'lavax'], onStart: vi.fn() });
    document.body.append(page);
    await vi.waitFor(() => { expect(page.querySelectorAll('button').length).toBeGreaterThan(0); });
    expect(unnamed(page)).toEqual([]);
  });

  const INTERACTIVE = 'button, a[href], [role="button"]';
  const mountIn = (mount: (host: HTMLElement) => void): HTMLElement => {
    const host = document.createElement('div');
    document.body.append(host);
    mount(host);
    return host;
  };

  it('victory and defeat screens (Continue link)', () => {
    setPendingResult(null);
    for (const make of [victoryScreen, defeatScreen]) {
      const host = mountIn((h) => { make().mount(h); });
      expect(unnamed(host, INTERACTIVE)).toEqual([]);
    }
  });

  it('objectives screen (advance and Retry buttons)', async () => {
    let xp = 0;
    while (levelFromXp(xp) < 10) xp += 1;
    const met: SaveV2 = {
      ...newEmptyState(),
      chapter: 2,
      garrison: ['a', 'b', 'c'].map((id) => ({ id, experience: xp, characterName: 'Fiara' })),
    };
    const run = async (initial: Result<SaveV2>, want: number): Promise<void> => {
      const store = fakeStore();
      store.loadResult = initial;
      const host = mountIn((h) => { objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' }).mount(h); });
      await vi.waitFor(() => { expect(host.querySelectorAll(INTERACTIVE).length).toBeGreaterThanOrEqual(want); });
      expect(unnamed(host, INTERACTIVE)).toEqual([]);
    };
    await run({ ok: true, value: met }, 2);
    await run({ ok: true, value: newEmptyState() }, 1);
  });

  it('garrison screen (hero rows and battle buttons)', async () => {
    const save: SaveV2 = {
      ...newEmptyState(),
      chapter: 1,
      garrison: ['Fiara', 'Aqua', 'Terra'].map((characterName, i) => ({ id: `h${String(i)}`, experience: 10 * i, characterName })),
    };
    const host = mountIn((h) => {
      garrisonScreen({
        load: () => Promise.resolve(save),
        navigate: () => undefined,
        alert: () => undefined,
        seed: () => 7,
        onMatch: () => undefined,
        avatarUrl: (k) => `url(${k})`,
      })(null).mount(h);
    });
    await vi.waitFor(() => { expect(host.querySelectorAll('[role="button"]').length).toBeGreaterThan(0); });
    expect(host.querySelectorAll('button').length).toBeGreaterThan(0);
    expect(unnamed(host, INTERACTIVE)).toEqual([]);
  });
});
