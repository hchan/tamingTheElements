// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import * as settings from './settings';
import * as sections from './settings-sections';
import type { Screen } from './screen';

describe('settings re-exports', () => {
  it('settings.ts re-exports the moved names unchanged', () => {
    expect(settings.applyA11y).toBe(sections.applyA11y);
    expect(settings.applyUiScale).toBe(sections.applyUiScale);
    expect(settings.audioControls).toBe(sections.audioControls);
  });
});

describe('section()', () => {
  it('starts Audio, Controls and Display open and Advanced collapsed', () => {
    for (const id of ['settingsAudio', 'settingsControls', 'settingsDisplay']) {
      expect(sections.section('Title', id).open).toBe(true);
    }
    expect(sections.section('Advanced', 'settingsAdvanced').open).toBe(false);
  });

  it('an explicit open argument overrides the default', () => {
    expect(sections.section('Advanced', 'settingsAdvanced', true).open).toBe(true);
    expect(sections.section('Audio', 'settingsAudio', false).open).toBe(false);
  });

  it('builds a details element with its id and a summary title', () => {
    const d = sections.section('Audio', 'settingsAudio');
    expect(d.tagName).toBe('DETAILS');
    expect(d.id).toBe('settingsAudio');
    expect(d.querySelector('summary')?.textContent).toBe('Audio');
  });
});

// Moved from the settings-sections e2e: the rendered Settings screen groups its fields under these headings,
// Audio/Controls/Display start open and Advanced (cheats, save export) starts collapsed.
describe('rendered Settings screen sections', () => {
  const store: SaveStore = {
    load: () => Promise.resolve({ ok: true as const, value: newEmptyState() }),
    save: (st) => Promise.resolve({ ok: true as const, value: st }),
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
  let screen: Screen | undefined;
  afterEach(() => {
    screen?.unmount();
    screen = undefined;
    document.body.replaceChildren();
  });

  it('names the scrolling form, which Firefox makes a Tab stop, and leaves it keyboard-reachable', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    screen = settings.settingsScreen(store);
    screen.mount(root);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    const form = root.querySelector('form.settingsForm');
    expect(form?.getAttribute('aria-label')).toBe('Settings options');
    // No tabindex=-1: that would take away keyboard scrolling of the box.
    expect(form?.hasAttribute('tabindex')).toBe(false);
  });

  it('has Audio, Controls, Display and Advanced sections with the expected open state', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    screen = settings.settingsScreen(store);
    screen.mount(root);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    const open = (id: string): boolean | undefined => root.querySelector<HTMLDetailsElement>(`#${id}`)?.open;
    const title = (id: string): string | undefined => root.querySelector(`#${id} > summary`)?.textContent ?? undefined;
    expect(title('settingsAudio')).toBe('Audio');
    expect(title('settingsControls')).toBe('Controls');
    expect(title('settingsDisplay')).toBe('Display');
    expect(title('settingsAdvanced')).toBe('Advanced');
    expect([open('settingsAudio'), open('settingsControls'), open('settingsDisplay'), open('settingsAdvanced')]).toEqual([true, true, true, false]);
    expect(root.querySelector('#settingsAdvanced')?.contains(root.querySelector('#cheatsMenu'))).toBe(true);
  });
});

describe('audioControls() with blocked storage', () => {
  it('builds the sliders at 100 and a change does not throw when window.localStorage throws', () => {
    const desc = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    try {
      const box = sections.audioControls();
      expect(box.tagName).toBe('FIELDSET');
      const sliders = box.querySelectorAll('input[type=range]');
      expect(sliders.length).toBe(2);
      for (const s of sliders) {
        expect((s as HTMLInputElement).value).toBe('100');
        (s as HTMLInputElement).value = '40';
        expect(() => s.dispatchEvent(new Event('change'))).not.toThrow();
        expect(s.getAttribute('aria-valuetext')).toBe('40 percent');
      }
    } finally {
      if (desc) Object.defineProperty(window, 'localStorage', desc);
      else Reflect.deleteProperty(window, 'localStorage');
    }
  });
});
