// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { mainMenuScreen } from './main-menu';
import { helpScreen } from './help';
import { tourPickView } from './tour';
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

function unnamed(root: Element): string[] {
  const buttons = [...root.querySelectorAll('button')];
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
    await vi.waitFor(() => { expect(sh.form()).toBeTruthy(); });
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
});
