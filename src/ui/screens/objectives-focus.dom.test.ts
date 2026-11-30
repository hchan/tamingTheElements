// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { objectivesScreen } from './objectives';

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

it('keeps the focused heading node when the save loads (chapter 3)', async () => {
  const s: SaveV2 = { ...newEmptyState(), chapter: 3 };
  const store: SaveStore = {
    load: () => Promise.resolve({ ok: true as const, value: s }),
    save: (v) => Promise.resolve({ ok: true as const, value: v }),
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
  host = document.createElement('div');
  document.body.append(host);
  objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' }).mount(host);
  const h1 = host.querySelector('h1');
  if (!h1) throw new Error('heading missing before load');
  h1.tabIndex = -1;
  h1.focus(); // as the router does
  expect(document.activeElement).toBe(h1);
  await new Promise((r) => setTimeout(r, 0));
  expect(host.querySelector('h1')).toBe(h1);
  expect(document.activeElement).toBe(h1);
  expect(h1.textContent).toBe('Chapter 3 Objectives');
});
