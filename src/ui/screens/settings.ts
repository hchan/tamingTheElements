import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE, newEmptyState, type SaveV2 } from '@core/menu-index';
import { screenBackdrop } from './screen-backdrop';
import '../styles/screen-backdrop.css';
import { onlineGuestControls } from './settings-online';
import { gameSpeedControls } from './settings-speed';
import { damageNumbersControl } from './settings-damage-numbers';
import { settingsHeaderRows } from './settings-title';
import { ARCADE_PREVIEW } from '../../game/platform/arcade-setting';
import {
  OS_A11Y_QUERIES,
  applyPrefsToSave,
  getPrefs,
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
  startOverControls,
  transferControls,
} from './settings-sections';
import { hasTouchScreen, readTouchForm, touchChanges, touchGroup } from './settings-touch';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { describeError } from '../../game/platform/storage/export-import';
import { tester } from '../../game/platform/tester/session';
import { withdraw } from '../../game/platform/storage/notices';
import { SAVE_UNREADABLE, isDamaged, type SaveStore } from '../../game/platform/storage/save-store';
import { announceLater, el, navigateHash } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { loadSave as readSave } from './main-menu';
import type { Screen } from './screen';

export { applyA11y, applyUiScale, audioControls };

/** Raw form values; radio values arrive as strings but are normalised to numbers. */
export interface SettingsForm {
  readonly displaySettings: string | number;
  /** Accessibility checkboxes; absent means "leave the saved choice alone". */
  readonly reduceMotion?: boolean;
  readonly highContrast?: boolean;
  /** Retired "Arcade Versus (preview)" opt-in, kept for old saves: absent leaves the key alone; nothing reads it any more. */
  readonly arcadePreview?: boolean;
}

function pick(
  table: Readonly<Record<string, number>>,
  raw: string | number,
  fallback: number,
): number {
  const n = typeof raw === 'number' ? raw : raw === '' ? Number.NaN : Number(raw);
  return Object.values(table).includes(n) ? n : fallback;
}

/**
 * Pure: returns a new save with the form applied. Values are written as NUMBERS (legacy wrote strings). The save's
 * `difficulty` and `garrisonSortOrder` are kept as they are: only the garrison battles read them and no menu reaches those.
 */
export function applySettings(
  save: SaveV2,
  form: SettingsForm,
  os: OsA11y = readOsPrefs(),
): SaveV2 {
  const base: SaveV2 = {
    ...save,
    displaySettings: pick(DISPLAY_SCALE, form.displaySettings, save.displaySettings),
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
    {
      reduceMotion: form.reduceMotion ?? current.reduceMotion,
      highContrast: form.highContrast ?? current.highContrast,
    },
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

function checkbox(
  name: 'reduceMotion' | 'highContrast',
  label: string,
  hint: string,
  checked: boolean,
): HTMLElement {
  const row = el('div', 'settingsOption');
  const id = `setting-${name}`;
  const input = el('input');
  input.type = 'checkbox';
  input.name = name;
  input.id = id;
  // The default is what the box showed, so Save can tell a box the player changed (see `readForm`).
  input.defaultChecked = checked;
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

/** While Settings is open the system setting may change: untouched boxes follow it. Returns the remover. */
function followSystem(root: () => HTMLElement | null): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  // Partial: a stubbed or old MediaQueryList has no listeners.
  type Query = Partial<Pick<MediaQueryList, 'addEventListener' | 'removeEventListener'>>;
  const queries: Query[] = OS_A11Y_QUERIES.map((q) => window.matchMedia(q));
  const follow = (): void => {
    const prefs = getPrefs();
    for (const name of ['reduceMotion', 'highContrast'] as const) {
      const box = root()?.querySelector<HTMLInputElement>(`input[name=${name}]`);
      if (box && box.checked === box.defaultChecked) box.defaultChecked = box.checked = prefs[name];
    }
  };
  for (const q of queries) q.addEventListener?.('change', follow);
  return () => {
    for (const q of queries) q.removeEventListener?.('change', follow);
  };
}

function readForm(form: HTMLFormElement): SettingsForm {
  const data = new FormData(form);
  const get = (k: keyof SettingsForm): string => {
    const v = data.get(k);
    return typeof v === 'string' ? v : '';
  };
  // Only a changed box is a choice; an untouched one only shows the system setting (`followSystem`).
  const changed: { reduceMotion?: boolean; highContrast?: boolean } = {};
  for (const name of ['reduceMotion', 'highContrast'] as const) {
    const box = form.querySelector<HTMLInputElement>(`input[name=${name}]`);
    if (box && box.checked !== box.defaultChecked) changed[name] = box.checked;
  }
  return { displaySettings: get('displaySettings'), ...changed };
}

/**
 * The choices the player changed on this screen. An untouched one is left as saved now: another tab may have imported or
 * saved since the form was drawn.
 */
function changedOnly(opened: SettingsForm, now: SettingsForm): SettingsForm {
  return {
    displaySettings: now.displaySettings === opened.displaySettings ? '' : now.displaySettings,
    ...(now.reduceMotion !== opened.reduceMotion && { reduceMotion: now.reduceMotion }),
    ...(now.highContrast !== opened.highContrast && { highContrast: now.highContrast }),
  };
}

/** Only these wait for the Save button (see `applySettings`); every other control writes as it changes. */
function introText(touchShown: boolean): string {
  const waiting = touchShown
    ? 'Size, Accessibility and On-screen buttons'
    : 'Size and Accessibility';
  return `Sound, controls and display. ${waiting} choices need Save; everything else changes at once.`;
}

function advancedSection(
  store: SaveStore,
  notice: string,
  onImported: (imported: SaveV2) => void,
): HTMLElement {
  const advanced = section('Advanced', 'settingsAdvanced', notice !== '' || tester.enabled);
  advanced.append(
    recordControls(),
    onlineGuestControls(),
    cheatsButton(),
    transferControls(store, onImported, notice),
  );
  return advanced;
}

/**
 * A browser submits a form on Enter from a checkbox, radio or slider, which here saves and leaves for the main menu: a press
 * meant for one control. Enter still works on Save, links, buttons and section headings.
 */
function enterStays(e: KeyboardEvent): void {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
}

/** Scrolls a status line into view: Settings is taller than the window. */
function reveal(line: HTMLElement): void {
  if (typeof line.scrollIntoView === 'function') line.scrollIntoView({ block: 'center' });
}

function submitHandler(
  store: SaveStore,
  form: HTMLFormElement,
  status: HTMLElement,
  touchShown: boolean,
  isAlive: () => boolean,
): (e: Event) => void {
  let inFlight = false;
  const opened = readForm(form);
  const openedTouch = readTouchForm(form);
  // The line is at the top of the form and Save is in a bar that follows the player down.
  const failed = (words: string): void => {
    status.textContent = words;
    reveal(status);
  };
  return (e) => {
    e.preventDefault();
    if (inFlight) return;
    inFlight = true;
    const values = changedOnly(opened, readForm(form));
    const touch = touchShown ? touchChanges(openedTouch, readTouchForm(form), readTouchLayout()) : readTouchLayout();
    // Apply onto the freshest stored save (an import or another tab may have changed it) and never
    // write when it could not be read: that would replace real progress with an empty save.
    void store
      .load()
      .then(async (r) => {
        if (!isAlive()) return;
        if (!r.ok) {
          failed(`Could not load your save, so nothing was changed. ${describeError(r.error)}`);
          return;
        }
        const change = (latest: SaveV2): SaveV2 => applySettings(latest, values);
        let next = change(r.value);
        const w = await store.save(next, (latest) => (next = change(latest)));
        if (!w.ok) {
          if (isAlive()) failed(`Could not save settings. ${describeError(w.error)}`);
          return;
        }
        // The write succeeded, so the global effects apply even if the player already left the screen.
        applyUiScale(next.displaySettings);
        applyA11y(next);
        writeTouchLayout(touch);
        applyTouchLayout(touch);
        if (isAlive()) navigateHash('main');
      })
      .catch(() => {
        // A rejecting store (not a failed Result) must still tell the user the save did not happen.
        if (isAlive()) failed('Could not save settings.');
      })
      .finally(() => {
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
    const touchShown = hasTouchScreen();
    page.append(...settingsHeaderRows(save), el('p', 'settingsIntro', introText(touchShown)));
    const form = el('form', 'settingsForm');
    // Firefox makes this scroll box a Tab stop (arrows and Page keys scroll it from there), so it needs a name.
    form.setAttribute('aria-label', 'Settings options');
    const status = el('div', 'settingsStatus');
    status.setAttribute('role', 'status');
    const saveBtn = el('button', 'menuButton', 'Save');
    saveBtn.type = 'submit';
    const back = el('a', 'menuLink', 'Back');
    back.href = '#main';
    const bar = el('div', 'settingsBar');
    bar.append(back, saveBtn);
    const advanced = advancedSection(store, notice, (imported) => {
      if (alive) renderForm(page, heading, imported, 'Save imported.');
    });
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
      radioGroup(
        'displaySettings',
        'Size',
        DISPLAY_SCALE,
        save.displaySettings,
        DEFAULT_DISPLAY_SCALE,
      ),
      gameSpeedControls(),
      damageNumbersControl(),
      accessibilityGroup(save),
    );
    form.append(status, audio, controls, display, advanced, bar);
    form.addEventListener('keydown', enterStays);
    form.addEventListener('submit', submitHandler(store, form, status, touchShown, isAlive));
    page.append(form);
    if (lostFocus) {
      heading.tabIndex = -1;
      heading.focus();
    }
    // What an import or a new save did is said far down, in Advanced; filled late, so a screen reader reads it.
    const told =
      notice === ''
        ? null
        : advanced.querySelector<HTMLElement>('.settingsTransfer .settingsStatus');
    if (told) {
      announceLater(told, notice);
      reveal(told);
    }
  }

  return {
    mount(container) {
      alive = true;
      const page = el('div', 'menuPage');
      node = page;
      container.append(page);
      const offs = [installTabWrap(() => node), followSystem(() => node)];
      offTab = () => { for (const off of offs) off(); };
      // One heading node for the whole screen: the router focuses it, so replacing it later would drop focus to the body.
      const heading = el('h1', 'heading', 'Settings');
      screenBackdrop(heading, 'settings');
      page.append(heading, el('p', undefined, 'Loading...'));
      const showLoadError = (detail: string, damaged = false): void => {
        const msg = el('div', 'settingsStatus', `Could not load your save. ${detail}`);
        msg.setAttribute('role', 'alert');
        const back = el('a', 'menuLink', 'Back');
        back.href = '#main';
        keepHeadingOnly(page, heading);
        // Import, or a new save when this one is damaged, is the way out; the form and Save stay hidden so nothing else overwrites it.
        const replaced =
          (note: string) =>
          (next: SaveV2): void => {
            withdraw(SAVE_UNREADABLE);
            if (alive) renderForm(page, heading, next, note);
          };
        page.append(msg, transferControls(store, replaced('Save imported.'), '', false));
        if (damaged)
          page.append(
            startOverControls(store, (next, note) => {
              replaced(note)(next);
            }),
          );
        page.append(back);
      };
      void store
        .load()
        .then((r) => {
          if (!alive) return;
          if (r.ok) {
            renderForm(page, heading, r.value);
            return;
          }
          // The validator's own words mean nothing to a player.
          const damaged = isDamaged(r.error);
          showLoadError(damaged ? 'It is damaged.' : describeError(r.error), damaged);
        })
        .catch(() => {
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
