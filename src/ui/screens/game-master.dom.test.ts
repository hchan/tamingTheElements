// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_CHARACTERS, migrate, type SaveV2 } from '@core/menu-index';
import { SAVE_KEY, createMemoryStorage } from '../../game/platform/storage/save-store';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { gameMasterScreen } from './game-master';
import type { Screen } from './screen';

const flushMicrotasks = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const SAVE: SaveV2 = {
  schemaVersion: 2,
  savedAt: 1,
  chapter: 1,
  garrisonSortOrder: 1,
  difficulty: 1,
  displaySettings: 1,
  garrison: [
    { id: 'g1', experience: 3, characterName: 'Fiara', createdTime: 1, lastModifiedTime: 1 },
  ],
  ladder: { season: "", rating: 1500, wins: 0, losses: 0 },
  tourClears: 0,
};

let current: { screen: Screen; host: HTMLElement } | null = null;
afterEach(() => {
  current?.screen.unmount();
  current?.host.remove();
  current = null;
});

function mount(initial: SaveV2 | null, wrap?: (s: SaveStore) => SaveStore) {
  const storage = createMemoryStorage(
    initial === null ? {} : { [SAVE_KEY]: JSON.stringify(initial) },
  );
  let store = createLocalSaveStore(storage, () => 42);
  if (wrap) store = wrap(store);
  const host = document.createElement('div');
  document.body.append(host);
  const screen = gameMasterScreen(store);
  screen.mount(host);
  current = { screen, host };
  const area = host.querySelector<HTMLTextAreaElement>('#gameMasterTextArea');
  if (area === null) throw new Error('no textarea');
  const status = host.querySelector<HTMLElement>('[role="status"]');
  if (status === null) throw new Error('no status');
  const button = (label: string): HTMLButtonElement => {
    const b = [...host.querySelectorAll('button')].find((x) => x.textContent === label);
    if (b === undefined) throw new Error(`no button ${label}`);
    return b;
  };
  const stored = (): SaveV2 | null => {
    const t = storage.getItem(SAVE_KEY);
    return t === null ? null : (JSON.parse(t) as SaveV2);
  };
  return { host, area, status, button, stored, storage };
}

describe('game master screen in the DOM', () => {
  it('shows the stored save JSON in an accessible textarea, with a Back link to the menu', async () => {
    const m = mount(SAVE);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    expect((JSON.parse(m.area.value) as SaveV2).garrison[0]?.characterName).toBe('Fiara');
    expect(m.area.getAttribute('aria-label')).toBe('Save JSON');
    expect(m.host.querySelector('h1')?.textContent).toBe('Game Master');
    expect(m.host.querySelector('a.menuButton')?.getAttribute('href')).toBe('#main');
    expect(m.host.querySelectorAll('button')).toHaveLength(7);
  });

  it('with no save the editor shows a fresh empty-state save (chapter 0, no heroes)', async () => {
    const m = mount(null);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    const shown = JSON.parse(m.area.value) as SaveV2;
    expect([shown.chapter, shown.garrison]).toEqual([0, []]);
  });

  it('a slow first read does not overwrite a preset or Clear clicked before it resolves', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const m = mount(SAVE, (s) => ({
      ...s,
      exportJson: async () => {
        await gate;
        return s.exportJson();
      },
    }));
    m.button('Chapter 3').click();
    const preset = m.area.value;
    expect((JSON.parse(preset) as SaveV2).chapter).toBe(3);
    release();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Chapter 3 preset written.');
    });
    await Promise.resolve();
    expect(m.area.value).toBe(preset);
  });

  it('Apply JSON writes an edited save to the store and says so', async () => {
    const m = mount(null);
    m.area.value = JSON.stringify({ ...SAVE, chapter: 3 });
    m.button('Apply JSON').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Save written.');
    });
    expect(m.stored()?.chapter).toBe(3);
  });

  it('Apply JSON reports invalid JSON and a non-object without touching the store', () => {
    const m = mount(SAVE);
    const before = m.storage.getItem(SAVE_KEY);
    m.area.value = '{nope';
    m.button('Apply JSON').click();
    expect(m.status.textContent).toMatch(/^Invalid JSON: /);
    m.area.value = '[1]';
    m.button('Apply JSON').click();
    expect(m.status.textContent).toBe('Invalid save: expected a JSON object');
    m.area.value = '{"schemaVersion":1,"chapter":"x"}';
    m.button('Apply JSON').click();
    expect(m.status.textContent).toMatch(/^Invalid save: /);
    expect(m.storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('Apply JSON with blank text clears the save', async () => {
    const m = mount(SAVE);
    m.area.value = '   ';
    m.button('Apply JSON').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Save cleared.');
    });
    expect(m.stored()).toBeNull();
  });

  it('Clear empties the textarea and the store', async () => {
    const m = mount(SAVE);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    m.button('Clear').click();
    expect(m.area.value).toBe('');
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Save cleared.');
    });
    expect(m.stored()).toBeNull();
  });

  it('Reload discards unsaved edits and shows the stored text again', async () => {
    const m = mount(SAVE);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    const original = m.area.value;
    m.area.value = 'scribble';
    m.button('Reload').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Reloaded.');
    });
    expect(m.area.value).toBe(original);
  });

  it('each chapter preset fills the editor and writes a migratable save at that chapter', async () => {
    const m = mount(null);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    for (const [label, chapter] of [
      ['Chapter 2', 2],
      ['Chapter 3', 3],
      ['Chapter 4', 4],
      ['Chapter complete', 4],
    ] as const) {
      m.button(label).click();
      await vi.waitFor(() => {
        expect(m.status.textContent).toBe(`${label} preset written.`);
      });
      const written = m.stored();
      expect(written?.chapter).toBe(chapter);
      expect(migrate(JSON.parse(m.area.value)).ok).toBe(true);
      expect((JSON.parse(m.area.value) as SaveV2).chapter).toBe(chapter);
      m.status.textContent = '';
    }
    expect(m.stored()?.garrison).toHaveLength(LEGACY_CHARACTERS.length);
  });

  it('shows the store error when a write fails', async () => {
    const m = mount(null, (s) => ({
      ...s,
      save: () => Promise.resolve({ ok: false, error: { kind: 'storage', message: 'full' } }),
    }));
    m.area.value = JSON.stringify(SAVE);
    m.button('Apply JSON').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toMatch(/^Could not write the save: .*full/);
    });
  });

  it('Reload with a rejecting or failed export keeps the text and shows an error', async () => {
    for (const exportJson of [
      () => Promise.reject(new Error('boom')),
      () => Promise.resolve({ ok: false as const, error: { kind: 'storage' as const, message: 'x' } }),
    ]) {
      const m = mount(SAVE, (s) => ({ ...s, exportJson }));
      await flushMicrotasks(); // let the first read settle
      m.area.value = 'edited';
      m.button('Reload').click();
      await vi.waitFor(() => {
        expect(m.status.textContent).toBe('Could not read the save.');
      });
      expect(m.area.value).toBe('edited');
      current?.screen.unmount();
      current?.host.remove();
    }
  });

  it('shows an error when a save or clear rejects', async () => {
    const m = mount(null, (s) => ({
      ...s,
      save: () => Promise.reject(new Error('boom')),
      clear: () => Promise.reject(new Error('boom')),
    }));
    m.area.value = JSON.stringify(SAVE);
    m.button('Apply JSON').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Could not write the save.');
    });
    m.status.textContent = '';
    m.button('Clear').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Could not write the save.');
    });
  });

  it('a failed first read shows an error and Apply JSON on the empty editor does not clear the save', async () => {
    for (const exportJson of [
      () => Promise.reject(new Error('boom')),
      () => Promise.resolve({ ok: false as const, error: { kind: 'storage' as const, message: 'x' } }),
    ]) {
      const m = mount(SAVE, (s) => ({ ...s, exportJson }));
      await vi.waitFor(() => {
        expect(m.status.textContent).toBe('Could not read the save.');
      });
      m.button('Apply JSON').click();
      await flushMicrotasks();
      expect(m.status.textContent).toBe('Could not read the save.');
      expect(m.stored()).not.toBeNull();
      // typing is a user edit: blank text after an edit may clear again
      m.area.value = '  ';
      m.area.dispatchEvent(new Event('input'));
      m.button('Apply JSON').click();
      await vi.waitFor(() => {
        expect(m.status.textContent).toBe('Save cleared.');
      });
      expect(m.stored()).toBeNull();
      current?.screen.unmount();
      current?.host.remove();
    }
  });

  it('shows an empty editor when the export fails, and unmount removes the page', async () => {
    const m = mount(SAVE, (s) => ({
      ...s,
      exportJson: () => Promise.resolve({ ok: false, error: { kind: 'storage', message: 'x' } }),
    }));
    await Promise.resolve();
    expect(m.area.value).toBe('');
    current?.screen.unmount();
    expect(m.host.querySelector('.menuPage')).toBeNull();
  });
});

describe('game master editor focus race', () => {
  it('a first read that resolves after focus and before input does not overwrite the editor', async () => {
    let release: (() => void) | null = null;
    const m = mount(SAVE, (s) => ({
      ...s,
      exportJson: async () => {
        await new Promise<void>((r) => {
          release = r;
        });
        return s.exportJson();
      },
    }));
    // Like Playwright fill(): focus, then (after the read lands) insert.
    m.area.dispatchEvent(new Event('focus'));
    (release as (() => void) | null)?.();
    await flushMicrotasks();
    expect(m.area.value).toBe('');
    m.area.value = '{"typed":1}';
    m.area.dispatchEvent(new Event('input'));
    expect(m.area.value).toBe('{"typed":1}');
  });
});

describe('game master keyboard and error state', () => {
  it('tab order is the DOM order: textarea, the seven buttons, Back, with nothing opted out of focus', () => {
    const m = mount(SAVE);
    const order = [...m.host.querySelectorAll<HTMLElement>('textarea, button, a[href]')];
    expect(order.map((n) => n.textContent || n.id)).toEqual([
      'gameMasterTextArea',
      'Apply JSON',
      'Reload',
      'Clear',
      'Chapter 2',
      'Chapter 3',
      'Chapter 4',
      'Chapter complete',
      'Back',
    ]);
    for (const n of order) {
      expect(n.getAttribute('tabindex')).toBeNull();
      expect((n as HTMLButtonElement).disabled).not.toBe(true);
    }
    for (const b of m.host.querySelectorAll('button')) expect(b.type).toBe('button');
    expect(m.status.getAttribute('role')).toBe('status');
  });

  it('the textarea takes focus, and Enter or Escape typed in it change neither the text, the status nor the store', async () => {
    const m = mount(SAVE);
    await vi.waitFor(() => {
      expect(m.area.value).not.toBe('');
    });
    const text = m.area.value;
    const before = m.storage.getItem(SAVE_KEY);
    m.area.focus();
    expect(document.activeElement).toBe(m.area);
    for (const key of ['Enter', 'Escape']) {
      m.area.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      m.area.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
    }
    await flushMicrotasks();
    expect(m.area.value).toBe(text);
    expect(m.status.textContent).toBe('');
    expect(m.storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('a button takes focus and a click from it (what Enter or Space fires on a button) applies the text', async () => {
    const m = mount(null);
    m.area.value = JSON.stringify({ ...SAVE, chapter: 2 });
    const apply = m.button('Apply JSON');
    apply.focus();
    expect(document.activeElement).toBe(apply);
    apply.click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Save written.');
    });
    expect(m.stored()?.chapter).toBe(2);
  });

  it('invalid input shows the error, keeps the typed text, and a later valid Apply replaces the error', async () => {
    const m = mount(SAVE);
    const before = m.storage.getItem(SAVE_KEY);
    m.area.value = '{"chapter":';
    m.button('Apply JSON').click();
    expect(m.status.textContent).toMatch(/^Invalid JSON: /);
    expect(m.area.value).toBe('{"chapter":');
    expect(m.storage.getItem(SAVE_KEY)).toBe(before);
    await flushMicrotasks();
    expect(m.status.textContent).toMatch(/^Invalid JSON: /);
    expect(m.storage.getItem(SAVE_KEY)).toBe(before);
    m.area.value = JSON.stringify({ ...SAVE, chapter: 2 });
    m.button('Apply JSON').click();
    await vi.waitFor(() => {
      expect(m.status.textContent).toBe('Save written.');
    });
    expect(m.stored()?.chapter).toBe(2);
  });
});
