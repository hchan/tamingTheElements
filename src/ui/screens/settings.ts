import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DISPLAY_SCALE,
  DEFAULT_GARRISON_SORT_ORDER,
  DIFFICULTY,
  DISPLAY_SCALE,
  GARRISON_SORT_ORDER,
  newEmptyState,
  type SaveV2,
} from '@core/menu-index';
import { screenBackdrop } from './screen-backdrop';
import '../styles/screen-backdrop.css';
import { onlineGuestControls } from './settings-online';
import { gameSpeedControls } from './settings-speed';
import { damageNumbersControl } from './settings-damage-numbers';
import { settingsRankRow, settingsRatingRow, settingsTitleRow } from './settings-title';
import { ARCADE_PREVIEW } from '../../game/platform/arcade-setting';
import {
  applyPrefsToSave,
  readOsPrefs,
  resolvePrefs,
  savedPrefs,
  type OsA11y,
} from '../../game/platform/a11y/prefs';
import {
  applyTouchLayout,
  readTouchLayout,
  writeTouchLayout,
} from '../../game/platform/a11y/touch-layout';
import {
  applyA11y,
  applyUiScale,
  audioControls,
  cheatsButton,
  recordControls,
  section,
  testerControls,
  transferControls,
} from './settings-sections';
import { hasTouchScreen, readTouchForm, touchGroup } from './settings-touch';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { describeError } from '../../game/platform/storage/export-import';
import { tester } from '../../game/platform/tester/session';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { el, navigateHash } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { loadSave as readSave } from './main-menu';
import type { Screen } from './screen';

export { applyA11y, applyUiScale, audioControls };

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
export function applySettings(save: SaveV2, form: SettingsForm, os: OsA11y = readOsPrefs()): SaveV2 {
  const base: SaveV2 = {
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


export function loadSave(): SaveV2 {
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

function accessibilityGroup(save: SaveV2): HTMLElement {
  const set = el('fieldset', 'settingsGroup');
  set.append(el('legend', 'heading', 'Accessibility'));
  const prefs = resolvePrefs(savedPrefs(save), readOsPrefs());
  set.append(
    checkbox(
      'reduceMotion',
      'Reduce motion',
      'Turns off screen shake, particles and spinning animations.',
      prefs.reduceMotion,
    ),
    checkbox(
      'highContrast',
      'High contrast',
      'Stronger borders and a colour-blind-safe palette.',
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

function advancedSection(
  store: SaveStore,
  save: SaveV2,
  notice: string,
  onImported: (imported: SaveV2) => void,
): HTMLElement {
  const advanced = section('Advanced', 'settingsAdvanced', notice !== '' || tester.enabled);
  advanced.append(
    el('h2', 'heading settingsSubheading', 'Garrison battles'),
    el('p', 'settingsNote', 'World Tour, Versus and Online set their own level: these two do not change them.'),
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
    transferControls(store, onImported, notice),
  );
  return advanced;
}

function submitHandler(
  store: SaveStore,
  form: HTMLFormElement,
  status: HTMLElement,
  touchShown: boolean,
  isAlive: () => boolean,
): (e: Event) => void {
  let inFlight = false;
  return (e) => {
    e.preventDefault();
    if (inFlight) return;
    inFlight = true;
    const values = readForm(form);
    const touch = touchShown ? readTouchForm(form) : readTouchLayout();
    // Apply onto the freshest stored save (an import or another tab may have changed it) and never
    // write when it could not be read: that would replace real progress with an empty save.
    void store.load().then(async (r) => {
      if (!isAlive()) return;
      if (!r.ok) {
        status.textContent = `Could not load your save, so nothing was changed. ${describeError(r.error)}`;
        return;
      }
      const next = applySettings(r.value, values);
      const w = await store.save(next);
      if (!w.ok) {
        if (isAlive()) status.textContent = `Could not save settings. ${describeError(w.error)}`;
        return;
      }
      // The write succeeded, so the global effects apply even if the player already left the screen.
      applyUiScale(next.displaySettings);
      applyA11y(next);
      writeTouchLayout(touch);
      applyTouchLayout(touch);
      if (isAlive()) navigateHash('main');
    }).catch(() => {
      // A rejecting store (not a failed Result) must still tell the user the save did not happen.
      if (isAlive()) status.textContent = 'Could not save settings.';
    }).finally(() => {
      inFlight = false;
    });
  };
}

/** Drops everything but `heading`: detaching and re-attaching the focused heading would drop focus to the body. */
function keepHeadingOnly(page: HTMLElement, heading: HTMLElement): void {
  for (const child of [...page.children]) if (child !== heading) child.remove();
}

/** `store` is the app's shared save store, so the battle (which loads from it) sees the same save. */
export function settingsScreen(store: SaveStore = createSaveStore(() => Date.now())): Screen {
  let node: HTMLElement | null = null;
  let alive = false;
  let offTab: (() => void) | null = null;
  const isAlive = (): boolean => alive;

  function renderForm(page: HTMLElement, heading: HTMLElement, save: SaveV2, notice = ''): void {
    applyUiScale(save.displaySettings);
    applyA11y(save);
    // Re-rendering removes the focused control (e.g. Import save); hand focus to the heading rather than the body.
    const lostFocus = page.contains(document.activeElement) && document.activeElement !== heading;
    keepHeadingOnly(page, heading);
    page.append(
      ...[settingsTitleRow(save.chapter), settingsRankRow(save.ladder), settingsRatingRow(save.ladder)].filter((n) => n !== null),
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
    const advanced = advancedSection(store, save, notice, (imported) => {
      if (alive) renderForm(page, heading, imported, 'Save imported.');
    });
    const touchShown = hasTouchScreen();
    const controls = section('Controls', 'settingsControls');
    const keys = el('a', 'menuLink', 'Key Bindings');
    keys.href = '#keyBindings';
    keys.id = 'keyBindingsLink';
    if (touchShown) controls.append(touchGroup(readTouchLayout()));
    controls.append(keys);
    const audio = section('Audio', 'settingsAudio');
    audio.append(audioControls());
    const display = section('Display', 'settingsDisplay');
    display.append(
      radioGroup('displaySettings', 'Size', DISPLAY_SCALE, save.displaySettings, DEFAULT_DISPLAY_SCALE),
      gameSpeedControls(),
      damageNumbersControl(),
      accessibilityGroup(save),
    );
    form.append(status, audio, controls, display, advanced, bar);
    form.addEventListener('submit', submitHandler(store, form, status, touchShown, isAlive));
    page.append(form);
    if (lostFocus) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  return {
    mount(container) {
      alive = true;
      const page = el('div', 'menuPage');
      node = page;
      container.append(page);
      offTab = installTabWrap(() => node);
      // One heading node for the whole screen: the router focuses it, so replacing it later would drop focus to the body.
      const heading = el('h1', 'heading', 'Settings');
      screenBackdrop(heading, 'settings');
      page.append(heading, el('p', undefined, 'Loading...'));
      const showLoadError = (detail: string): void => {
        const msg = el('div', 'settingsStatus', `Could not load your save. ${detail}`);
        msg.setAttribute('role', 'alert');
        const back = el('a', 'menuLink', 'Back');
        back.href = '#main';
        keepHeadingOnly(page, heading);
        // Import is the way out of an unreadable save; the form and Save stay hidden so nothing overwrites it.
        const recover = transferControls(
          store,
          (imported) => {
            if (alive) renderForm(page, heading, imported, 'Save imported.');
          },
          '',
          false,
        );
        page.append(msg, recover, back);
      };
      void store.load().then((r) => {
        if (!alive) return;
        if (r.ok) {
          renderForm(page, heading, r.value);
          return;
        }
        showLoadError(describeError(r.error));
      }).catch(() => {
        if (alive) showLoadError('');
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
