import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DISPLAY_SCALE,
  DEFAULT_GARRISON_SORT_ORDER,
  DIFFICULTY,
  DISPLAY_SCALE,
  GARRISON_SORT_ORDER,
  fullGarrison,
  metaIdSource,
  newEmptyState,
  seedSfc32,
  type SaveV1,
} from '@core/menu-index';
import { onlineGuestControls } from './settings-online';
import { gameSpeedControls } from './settings-speed';
import { ARCADE_PREVIEW } from '../../game/platform/arcade-setting';
import { getRecordSetting, setRecordSetting } from '../../game/platform/record-setting';
import {
  applyPrefsToDocument,
  applyPrefsToSave,
  getPrefs,
  readOsPrefs,
  resolvePrefs,
  savedPrefs,
  setSavedPrefs,
  type OsA11y,
} from '../../game/platform/a11y/prefs';
import {
  applyTouchLayout,
  readTouchLayout,
  writeTouchLayout,
} from '../../game/platform/a11y/touch-layout';
import { hasTouchScreen, readTouchForm, touchGroup } from './settings-touch';
import { VOLUME_BUSES, readVolumes, writeVolume, type VolumeBus } from '../../game/platform/volume-setting';
import { parseBindings, setBindings } from '../../game/platform/input/bindings';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { describeError, prepareExport, runImport } from '../../game/platform/storage/export-import';
import { tester } from '../../game/platform/tester/session';
import { requestOpenTesterPanel } from '../tester/install';
import { canvasFraction } from '../display-scale';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { el, navigateHash } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { loadSave as readSave } from './main-menu';
import type { Screen } from './screen';

/** Raw form values; radio values arrive as strings but are normalised to numbers. */
export interface SettingsForm {
  readonly difficulty: string | number;
  readonly displaySettings: string | number;
  readonly garrisonSortOrder: string | number;
  /** Accessibility checkboxes; absent means "leave the saved choice alone". */
  readonly reduceMotion?: boolean;
  readonly highContrast?: boolean;
  /** Retired "Arcade Versus (preview)" opt-in, kept for old saves: absent leaves the key alone; nothing reads it any more. */
  readonly arcadePreview?: boolean;
}

function pick(table: Readonly<Record<string, number>>, raw: string | number, fallback: number): number {
  const n = typeof raw === 'number' ? raw : raw === '' ? Number.NaN : Number(raw);
  return Object.values(table).includes(n) ? n : fallback;
}

/** Pure: returns a new save with the form applied. Values are written as NUMBERS (legacy wrote strings). */
export function applySettings(save: SaveV1, form: SettingsForm, os: OsA11y = readOsPrefs()): SaveV1 {
  const base: SaveV1 = {
    ...save,
    difficulty: pick(DIFFICULTY, form.difficulty, save.difficulty),
    displaySettings: pick(DISPLAY_SCALE, form.displaySettings, save.displaySettings),
    garrisonSortOrder: pick(GARRISON_SORT_ORDER, form.garrisonSortOrder, save.garrisonSortOrder),
  };
  // The retired TURN relay setting may hold a password; drop it from any old save on the next save.
  Reflect.deleteProperty(base, 'turnServer');
  if (form.arcadePreview !== undefined) {
    Reflect.deleteProperty(base, ARCADE_PREVIEW);
    if (form.arcadePreview) base[ARCADE_PREVIEW] = true;
  }
  if (form.reduceMotion === undefined && form.highContrast === undefined) return base;
  const current = resolvePrefs(savedPrefs(save), os);
  return applyPrefsToSave(
    base,
    { reduceMotion: form.reduceMotion ?? current.reduceMotion, highContrast: form.highContrast ?? current.highContrast },
    os,
  );
}

/** Makes the saved accessibility choices take effect now (document attributes and the fx/HUD readers). */
export function applyA11y(save: SaveV1): void {
  setSavedPrefs(savedPrefs(save));
  applyPrefsToDocument(getPrefs());
}

export function applyUiScale(scale: number, root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--ui-scale', String(scale));
  root.style.setProperty('--canvas-fraction', String(canvasFraction(scale)));
}

export function loadSave(): SaveV1 {
  try {
    return readSave(tester.saveStorage(window.localStorage)) ?? newEmptyState();
  } catch {
    return newEmptyState();
  }
}

function radioGroup(
  name: keyof SettingsForm,
  legend: string,
  table: Readonly<Record<string, number>>,
  current: number,
  fallback: number,
): HTMLElement {
  const set = el('fieldset', 'settingsGroup');
  set.append(el('legend', 'heading', legend));
  const selected = Object.values(table).includes(current) ? current : fallback;
  for (const [label, value] of Object.entries(table)) {
    const row = el('label', 'settingsOption');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = String(value);
    input.checked = value === selected;
    row.append(input, ` ${label}`);
    set.append(row);
  }
  return set;
}

function checkbox(name: 'reduceMotion' | 'highContrast', label: string, hint: string, checked: boolean): HTMLElement {
  const row = el('div', 'settingsOption');
  const id = `setting-${name}`;
  const input = el('input');
  input.type = 'checkbox';
  input.name = name;
  input.id = id;
  input.checked = checked;
  input.setAttribute('aria-describedby', `${id}-hint`);
  const lab = el('label', undefined, label);
  lab.htmlFor = id;
  const note = el('div', 'info', hint);
  note.id = `${id}-hint`;
  row.append(input, ' ', lab, note);
  return row;
}

function accessibilityGroup(save: SaveV1): HTMLElement {
  const set = el('fieldset', 'settingsGroup');
  set.append(el('legend', 'heading', 'Accessibility'));
  const prefs = resolvePrefs(savedPrefs(save), readOsPrefs());
  set.append(
    checkbox(
      'reduceMotion',
      'Reduce motion',
      'Turns off screen shake, particles and spinning animations. Follows your device setting until you change it.',
      prefs.reduceMotion,
    ),
    checkbox(
      'highContrast',
      'High contrast',
      'Stronger borders and a colour-blind-safe palette for health bars and status icons.',
      prefs.highContrast,
    ),
  );
  return set;
}

function readForm(form: HTMLFormElement): SettingsForm {
  const data = new FormData(form);
  const get = (k: keyof SettingsForm): string => {
    const v = data.get(k);
    return typeof v === 'string' ? v : '';
  };
  return {
    difficulty: get('difficulty'),
    displaySettings: get('displaySettings'),
    garrisonSortOrder: get('garrisonSortOrder'),
    reduceMotion: data.has('reduceMotion'),
    highContrast: data.has('highContrast'),
  };
}

function download(file: { filename: string; text: string }): void {
  const url = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }));
  const a = el('a');
  a.href = url;
  a.download = file.filename;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

/** Export save / Import save buttons with a status line for validation errors. */
function transferControls(store: SaveStore, onImported: (save: SaveV1) => void, notice = ''): HTMLElement {
  const box = el('div', 'settingsTransfer');
  const status = el('div', 'settingsStatus');
  status.setAttribute('role', 'status');
  status.textContent = notice;

  const exportBtn = el('button', 'menuButton', 'Export save');
  exportBtn.type = 'button';
  exportBtn.addEventListener('click', () => {
    void prepareExport(store).then((r) => {
      if (r.ok) {
        download(r.value);
        status.textContent = `Exported ${r.value.filename}`;
      } else {
        status.textContent = r.message;
      }
    });
  });

  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    void file
      .text()
      .then((text) =>
        runImport(store, text, () => window.confirm('Importing will overwrite your current save. Continue?')),
      )
      .then((out) => {
        if (out.status === 'imported') {
          applyUiScale(out.save.displaySettings);
          applyA11y(out.save);
          setBindings(parseBindings(out.save.keyBindings));
          onImported(out.save);
        } else {
          status.textContent = out.status === 'error' ? out.message : 'Import cancelled.';
        }
      })
      .catch((e: unknown) => {
        status.textContent = `Import failed: ${e instanceof Error ? e.message : String(e)}`;
      });
  });

  const importBtn = el('button', 'menuButton', 'Import save');
  importBtn.type = 'button';
  importBtn.addEventListener('click', () => {
    fileInput.click();
  });

  box.append(exportBtn, importBtn, fileInput, status);
  return box;
}

const VOLUME_LABELS: Readonly<Record<VolumeBus, string>> = { music: 'Music volume', sfx: 'Sound effects volume' };

/** Immediate (not part of Save, device-local) volume sliders; the next battle uses them. */
export function audioControls(): HTMLElement {
  const box = el('fieldset', 'settingsGroup');
  box.append(el('legend', 'heading', 'Audio'));
  const vols = readVolumes(window.localStorage);
  for (const bus of VOLUME_BUSES) {
    const row = el('div', 'settingsOption');
    const id = `volume-${bus}`;
    const lab = el('label', undefined, VOLUME_LABELS[bus]);
    lab.htmlFor = id;
    const input = el('input');
    input.type = 'range';
    input.id = id;
    input.name = id;
    input.min = '0';
    input.max = '100';
    input.step = '5';
    input.value = String(Math.round(vols[bus] * 100));
    // A bare number says nothing about the scale; announce "40 percent" (as the gamepad deadzone slider does).
    const speak = (): void => {
      input.setAttribute('aria-valuetext', `${input.value} percent`);
    };
    speak();
    input.addEventListener('input', speak);
    input.addEventListener('change', () => {
      speak();
      writeVolume(bus, Number(input.value) / 100, window.localStorage);
    });
    row.append(lab, ' ', input);
    box.append(row);
  }
  return box;
}

/** Immediate (not part of Save) checkbox: local-only playtest recording, default off. */
function recordControls(): HTMLElement {
  const box = el('div', 'settingsGroup');
  const row = el('label', 'settingsOption');
  const input = el('input');
  input.type = 'checkbox';
  input.id = 'recordPlaytests';
  input.checked = getRecordSetting();
  input.addEventListener('change', () => {
    setRecordSetting(input.checked);
  });
  row.append(input, ' Record playtests (kept on this device only)');
  const viewer = el('a', 'menuButton', 'Replay viewer');
  viewer.href = '#replay';
  box.append(row, viewer);
  return box;
}

/** Tester mode (docs/TESTER-MODE.md) as one checkbox: ticking it unlocks a full garrison (every race, level 15) in a throwaway save. */
function testerControls(store: SaveStore): HTMLElement {
  const box = el('div', 'settingsGroup');
  const row = el('label', 'settingsOption');
  const input = el('input');
  input.type = 'checkbox';
  input.id = 'unlockGarrison';
  input.checked = tester.enabled;
  const status = el('div', 'settingsStatus');
  status.id = 'testerCodeStatus';
  status.setAttribute('role', 'status');
  input.addEventListener('change', () => {
    if (!input.checked) {
      tester.disable();
      status.textContent = 'Tester mode is off.';
      return;
    }
    tester.enable();
    tester.applyFullCheat();
    const now = Date.now();
    void store.load().then(async (r) => {
      if (!r.ok) return;
      await store.save(fullGarrison(r.value, now, metaIdSource(seedSfc32(now >>> 0, 'meta'))));
      status.textContent = 'Full garrison unlocked (tester mode: progress is not saved). Turn it off from the TESTER MODE badge or here.';
    });
  });
  row.append(input, ' Unlock full garrison (tester mode, progress not saved)');
  box.append(row, status);
  return box;
}

/** The old main-menu Cheats / Tester options switch (the Konami code still works): same ids, now on Settings. */
function cheatsButton(): HTMLElement {
  const t = el('button', 'menuButton', tester.enabled ? 'Tester options' : 'Cheats');
  t.type = 'button';
  t.id = tester.enabled ? 'testerOptionsMenu' : 'cheatsMenu';
  t.addEventListener('click', () => {
    const first = !tester.enabled;
    if (first) {
      tester.enable();
      t.textContent = 'Tester options';
      t.id = 'testerOptionsMenu';
    }
    requestOpenTesterPanel(first);
  });
  return t;
}

/** A collapsible settings section; every section but Advanced starts open. */
function section(title: string, id: string, open = id !== 'settingsAdvanced'): HTMLDetailsElement {
  const d = el('details', 'settingsSection');
  d.id = id;
  d.open = open;
  d.append(el('summary', 'settingsSummary', title));
  return d;
}

/** `store` is the app's shared save store, so the battle (which loads from it) sees the same save. */
export function settingsScreen(store: SaveStore = createSaveStore(() => Date.now())): Screen {
  let node: HTMLElement | null = null;
  let alive = false;
  let offTab: (() => void) | null = null;
  const isAlive = (): boolean => alive;

  function renderForm(page: HTMLElement, save: SaveV1, notice = ''): void {
    applyUiScale(save.displaySettings);
    applyA11y(save);
    page.replaceChildren(
      el('h1', 'heading', 'Settings'),
      el('p', 'settingsIntro', 'Sound, controls and display. Press Save to keep your changes.'),
    );
    const form = el('form', 'settingsForm');
    const status = el('div', 'settingsStatus');
    status.setAttribute('role', 'status');
    const saveBtn = el('button', 'menuButton', 'Save');
    saveBtn.type = 'submit';
    const back = el('a', 'menuLink', 'Back');
    back.href = '#main';
    const bar = el('div', 'settingsBar');
    bar.append(back, saveBtn);
    const advanced = section('Advanced', 'settingsAdvanced', notice !== '' || tester.enabled);
    advanced.append(
      el('h2', 'heading settingsSubheading', 'World Tour'),
      radioGroup('difficulty', 'Difficulty', DIFFICULTY, save.difficulty, DEFAULT_DIFFICULTY),
      radioGroup(
        'garrisonSortOrder',
        'Garrison Sort Order',
        GARRISON_SORT_ORDER,
        save.garrisonSortOrder,
        DEFAULT_GARRISON_SORT_ORDER,
      ),
      el('h2', 'heading settingsSubheading', 'Other'),
      recordControls(),
      onlineGuestControls(),
      testerControls(store),
      cheatsButton(),
      transferControls(
        store,
        (imported) => {
          if (alive) renderForm(page, imported, 'Save imported.');
        },
        notice,
      ),
    );
    const touchShown = hasTouchScreen();
    const controls = section('Controls', 'settingsControls');
    const keys = el('a', 'menuLink', 'Key bindings');
    keys.href = '#keyBindings';
    keys.id = 'keyBindingsLink';
    if (touchShown) controls.append(touchGroup(readTouchLayout()));
    controls.append(keys);
    const audio = section('Audio', 'settingsAudio');
    audio.append(audioControls());
    const display = section('Display', 'settingsDisplay');
    display.append(
      radioGroup('displaySettings', 'Display Size', DISPLAY_SCALE, save.displaySettings, DEFAULT_DISPLAY_SCALE),
      gameSpeedControls(),
      accessibilityGroup(save),
    );
    form.append(status, audio, controls, display, advanced, bar);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const values = readForm(form);
      const touch = touchShown ? readTouchForm(form) : readTouchLayout();
      // Apply onto the freshest stored save (an import or another tab may have changed it) and never
      // write when it could not be read: that would replace real progress with an empty save.
      void store.load().then(async (r) => {
        if (!alive) return;
        if (!r.ok) {
          status.textContent = `Could not load your save, so nothing was changed. ${describeError(r.error)}`;
          return;
        }
        const next = applySettings(r.value, values);
        const w = await store.save(next);
        if (!isAlive()) return;
        if (!w.ok) {
          status.textContent = `Could not save settings. ${describeError(w.error)}`;
          return;
        }
        applyUiScale(next.displaySettings);
        applyA11y(next);
        writeTouchLayout(touch);
        applyTouchLayout(touch);
        navigateHash('main');
      });
    });
    page.append(form);
  }

  return {
    mount(container) {
      alive = true;
      const page = el('div', 'menuPage');
      node = page;
      container.append(page);
      offTab = installTabWrap(() => node);
      page.append(el('h1', 'heading', 'Settings'), el('p', undefined, 'Loading...'));
      void store.load().then((r) => {
        if (!alive) return;
        if (r.ok) {
          renderForm(page, r.value);
          return;
        }
        const msg = el('div', 'settingsStatus', `Could not load your save. ${describeError(r.error)}`);
        msg.setAttribute('role', 'alert');
        const back = el('a', 'menuLink', 'Back');
        back.href = '#main';
        page.replaceChildren(el('h1', 'heading', 'Settings'), msg, back);
      });
    },
    unmount() {
      alive = false;
      offTab?.();
      offTab = null;
      node?.remove();
      node = null;
    },
  };
}
