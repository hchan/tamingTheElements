/**
 * DEV/test-only game master (legacy GameMaster): view and edit the save JSON and apply chapter presets.
 * The router only wires this behind `import.meta.env.DEV || MODE === 'test'`, so production drops it.
 */
import {
  CHAPTERS,
  LEGACY_CHARACTERS,
  CHARACTER_TEXT,
  type CharacterId,
  DEFAULT_DIFFICULTY,
  DEFAULT_DISPLAY_SCALE,
  DEFAULT_GARRISON_SORT_ORDER,
  metaIdSource,
  migrate,
  newLadderRecord,
  seedSfc32,
  type Sfc32,
  type SaveV2,
} from '@core/menu-index';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { el, menuButton, statusEl } from '../dom';
import type { Screen } from './screen';

export type Preset = 2 | 3 | 4 | 'complete';
export const PRESETS: readonly Preset[] = [2, 3, 4, 'complete'];

function maxXp(chapter: number): number {
  return CHAPTERS.find((c) => c.chapter === chapter)?.maxXp ?? 0;
}

function nameOf(id: CharacterId): string {
  return CHARACTER_TEXT.get(id)?.name ?? id;
}

/** Pure: builds a v1 save like legacy chapterHelper (5 random characters at cap-1) or chapterComplete (all at cap). */
export function buildPreset(preset: Preset, meta: Sfc32, now: number): SaveV2 {
  const ids = metaIdSource(meta);
  const chapter = preset === 'complete' ? 4 : preset;
  const entry = (characterName: string, experience: number): SaveV2['garrison'][number] => ({
    id: ids.next(),
    experience,
    characterName,
    createdTime: now,
    lastModifiedTime: now,
  });
  const garrison: SaveV2['garrison'] = [];
  if (preset === 'complete') {
    for (const c of LEGACY_CHARACTERS) garrison.push(entry(nameOf(c.id), maxXp(4)));
  } else {
    for (let i = 0; i < 5; i++) garrison.push(entry(nameOf(meta.pick(LEGACY_CHARACTERS).id), maxXp(chapter) - 1));
  }
  return {
    schemaVersion: 2,
    savedAt: now,
    chapter,
    garrisonSortOrder: DEFAULT_GARRISON_SORT_ORDER,
    difficulty: DEFAULT_DIFFICULTY,
    displaySettings: DEFAULT_DISPLAY_SCALE,
    garrison,
    createdTime: now,
    ladder: newLadderRecord(),
    tourClears: 0,
    lastModifiedTime: now,
  };
}

/** Pure: parses and validates editor text; empty text means "clear the save". */
export function parseEditorText(text: string): { ok: true; save: SaveV2 | null } | { ok: false; message: string } {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: true, save: null };
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch (e) {
    return { ok: false, message: `Invalid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, message: 'Invalid save: expected a JSON object' };
  }
  const r = migrate(raw);
  return r.ok ? { ok: true, save: r.value } : { ok: false, message: `Invalid save: ${JSON.stringify(r.error)}` };
}

/** The stored JSON, or undefined when the export failed or the store rejected. */
async function readStored(store: SaveStore): Promise<string | undefined> {
  try {
    const r = await store.exportJson();
    return r.ok ? r.value : undefined;
  } catch {
    return undefined;
  }
}

interface Editor {
  area: HTMLTextAreaElement;
  status: HTMLElement;
  /** Marks the editor text as edited or replaced, so a slow first read (IndexedDB) cannot overwrite it. */
  touch(): void;
  /** True while the first read failed and the user has not edited, reloaded or replaced the text: blank text is not a deliberate clear. */
  readFailed(): boolean;
  /** Called after a successful Reload. */
  readOk(): void;
}

function buildEditor(store: SaveStore): Editor {
  const area = el('textarea');
  area.id = 'gameMasterTextArea';
  area.setAttribute('aria-label', 'Save JSON');
  area.rows = 24;
  area.cols = 80;
  /** Set once the editor text is edited or replaced, so a slow first read (IndexedDB) cannot overwrite it. */
  let touched = false;
  let readFailed = false;
  area.addEventListener('input', () => {
    touched = true;
    readFailed = false;
  });
  // fill() focuses before inserting; a read resolving in between would move the caret to the end.
  area.addEventListener('focus', () => {
    touched = true;
  });
  const status = statusEl('div', 'settingsStatus');
  void readStored(store).then((t) => {
    if (t === undefined) {
      readFailed = true;
      status.textContent = 'Could not read the save.';
      return;
    }
    if (!touched) area.value = t;
  });
  return {
    area,
    status,
    touch() {
      touched = true;
      readFailed = false;
    },
    readFailed: () => readFailed,
    readOk() {
      readFailed = false;
    },
  };
}

/** Resolves once stored; the status line is set only after the write, so tests can wait on it. */
async function writeSave(store: SaveStore, status: HTMLElement, save: SaveV2 | null, done: string): Promise<void> {
  try {
    if (save === null) {
      await store.clear();
      status.textContent = done;
      return;
    }
    const r = await store.save(save);
    status.textContent = r.ok ? done : `Could not write the save: ${JSON.stringify(r.error)}`;
  } catch {
    status.textContent = 'Could not write the save.';
  }
}

function buildButtons(store: SaveStore, ed: Editor): HTMLElement[] {
  const { area, status } = ed;
  const write = (save: SaveV2 | null, done: string): Promise<void> => writeSave(store, status, save, done);
  const buttons: HTMLElement[] = [
    menuButton('Apply JSON', () => {
      const r = parseEditorText(area.value);
      if (!r.ok) {
        status.textContent = r.message;
        return;
      }
      if (r.save === null && ed.readFailed()) {
        status.textContent = 'Could not read the save.';
        return;
      }
      void write(r.save, r.save === null ? 'Save cleared.' : 'Save written.');
    }),
    menuButton('Reload', () => {
      void readStored(store).then((t) => {
        if (t === undefined) {
          status.textContent = 'Could not read the save.';
          return;
        }
        area.value = t;
        ed.readOk();
        status.textContent = 'Reloaded.';
      });
    }),
    menuButton('Clear', () => {
      ed.touch();
      area.value = '';
      void write(null, 'Save cleared.');
    }),
  ];
  for (const p of PRESETS) {
    const label = p === 'complete' ? 'Chapter complete' : `Chapter ${String(p)}`;
    buttons.push(
      menuButton(label, () => {
        const now = Date.now();
        const save = buildPreset(p, seedSfc32(now >>> 0, 'meta'), now);
        ed.touch();
        area.value = JSON.stringify(save, undefined, 2);
        void write(save, `${label} preset written.`);
      }),
    );
  }
  return buttons;
}

/** Writes go through the SaveStore, so IndexedDB (the source of truth) and the localStorage mirror both change. */
export function gameMasterScreen(store: SaveStore = createSaveStore(() => Date.now())): Screen {
  let node: HTMLElement | null = null;
  return {
    mount(container) {
      node = el('div', 'menuPage');
      node.append(el('h1', 'heading', 'Game Master'));
      const ed = buildEditor(store);
      const back = el('a', 'menuButton', 'Back');
      back.href = '#main';
      node.append(ed.area, el('div'), ...buildButtons(store, ed), back, ed.status);
      container.append(node);
    },
    unmount() {
      node?.remove();
      node = null;
    },
  };
}
