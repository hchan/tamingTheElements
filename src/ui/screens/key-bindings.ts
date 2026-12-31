import { ASSIST_ENABLED, newEmptyState, type SaveV2 } from '@core/menu-index';
import {
  ACTION_LABELS,
  actionKeyLabel,
  GAME_ACTIONS,
  SF_PRESET_BINDINGS,
  SLOTS_PER_ACTION,
  bindSteal,
  bindingsToSave,
  clearAlternate,
  codeLabel,
  getBindings,
  isShortcut,
  parseBindings,
  resetBindings,
  setBindings,
  tryBind,
  type Bindings,
  type GameAction,
} from '../../game/platform/input/bindings';
import { getPadOverrides, padButtonFor, padButtonLabel } from '../../game/platform/input/pad-bindings';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { notePendingBindings, withKeyRecord } from '../../game/platform/storage/pending-bindings';
import { tester } from '../../game/platform/tester/session';
import { followConnection, reloadAdvice, reloadButton } from '../../game/platform/reload-advice';
import { retryLoad } from '../../game/platform/retry-load';
import { announceLater, asWritten, el, statusEl } from '../dom';
import { backTarget } from '../keyboard';
import { watchStoredKey } from '../../game/platform/storage/watch-stored-key';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { bindingTable, relabelRows } from './binding-table';
import { assistKeyFree } from './help-controls';
import { loadSave } from './main-menu';
import type { PadSection } from './pad-bindings-section';
import type { Screen } from './screen';

export interface KeyBinding {
  readonly action: string;
  readonly keys: readonly string[];
}

/** Player-facing system keys; debug cheats (I Win, Freeze, CaptureWin) are deliberately omitted. */
export const KEY_BINDINGS: readonly KeyBinding[] = [
  { action: 'Toggle Pause', get keys() { return [`SHIFT-${codeLabel('KeyP')}`, 'ESCAPE', `GAMEPAD ${padButtonLabel(padButtonFor(getPadOverrides(), 'pause')).toUpperCase()}`]; } },
  { action: 'Toggle Mute', get keys() { return [`CTRL-${codeLabel('KeyM')}`]; } },
  { action: 'Back (menus)', keys: ['ESCAPE'] },
];

export function formatKeys(keys: readonly string[]): string {
  return keys.join(' or ');
}

/** Pure: the save with the bindings written (or removed when they equal the defaults). */
export function saveWithBindings(save: SaveV2, bindings: Bindings): SaveV2 {
  return withKeyRecord(save, bindingsToSave(bindings));
}

/** Bindings stored in a save, sanitised; the defaults when absent. */
export function bindingsFromSave(save: SaveV2 | null): Bindings {
  return parseBindings(save?.keyBindings);
}

function readLocal(): SaveV2 {
  try {
    return loadSave(window.localStorage) ?? newEmptyState();
  } catch {
    return newEmptyState();
  }
}

export function assistGNote(): string {
  const g = codeLabel('KeyG');
  return `${g} is bound to an action, so ${g} no longer calls your partner (Assist) on the keyboard.`;
}

export const NOT_SAVED_NOTE = ' Not saved: it applies this session only.';

/** True when the bindings were written; false when storage failed (they still apply this session). */
async function persist(store: SaveStore | undefined, bindings: Bindings): Promise<boolean> {
  if (store) {
    // Noted before the first await, so a reload before the write lands keeps the change. Tester-mode saves are
    // thrown away on reload, so there is nothing to keep there.
    const settled = tester.usesThrowawaySlot() ? undefined : notePendingBindings(bindingsToSave(bindings));
    try {
      const r = await store.load();
      if (!r.ok) return false;
      const change = (latest: SaveV2): SaveV2 => saveWithBindings(latest, bindings);
      return (await store.save(change(r.value), change)).ok;
    } catch {
      return false;
    } finally {
      settled?.();
    }
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(saveWithBindings(readLocal(), bindings)));
    return true;
  } catch {
    return false;
  }
}

/** Says so only while an action holds G: empty and unstyled otherwise, so it takes no room. */
function showAssistKeyNote(note: HTMLElement, bindings: Bindings): void {
  const text = ASSIST_ENABLED && !assistKeyFree(bindings) ? assistGNote() : '';
  if (note.textContent === text) return;
  note.textContent = text;
  note.className = text === '' ? '' : 'settingsNote';
}

function bindingTableShell(): HTMLTableElement {
  return bindingTable('Game controls', ['Action', 'Key', 'Alternate key']);
}

/** The words of `formatKeys`, with each key's name kept as printed by a page translator and the "or" left to it. */
function fixedKeysCell(keys: readonly string[]): HTMLTableCellElement {
  const td = el('td');
  keys.forEach((k, i) => {
    td.append(i > 0 ? ' or ' : '', asWritten(el('span', undefined, k)));
  });
  return td;
}

function fixedKeysTable(): HTMLTableElement {
  const system = bindingTable('Fixed keys');
  for (const b of KEY_BINDINGS) {
    const tr = el('tr');
    const th = el('th', undefined, b.action);
    th.scope = 'row';
    tr.append(th, fixedKeysCell(b.keys));
    system.append(tr);
  }
  return system;
}

type Capture = { action: GameAction; slot: number } | null;

function appendHeader(page: HTMLElement): void {
  page.append(el('h1', 'heading', 'Key Bindings'));
  // Back first, in the sticky top bar (as on Settings): 60 controls follow, so Back must not be the last Tab stop.
  const back = el('a', 'menuLink', 'Back');
  back.setAttribute('href', backTarget('keyBindings'));
  const bar = el('div', 'settingsBar');
  bar.append(back);
  page.append(bar);
  page.append(
    el(
      'p',
      undefined,
      'Choose an action key to change it, then press the new key. Escape cancels; Backspace clears an alternate key.',
    ),
  );
}

interface Session {
  bindings: Bindings;
  capture: Capture;
  readonly status: HTMLElement;
  readonly save: () => void;
  readonly finish: (focusId: string | null) => void;
}

function bindingRow(bindings: Bindings, action: GameAction, startCapture: (action: GameAction, slot: number, btn: HTMLElement) => void): HTMLTableRowElement {
  const tr = el('tr');
  // The bar's key name comes from the same source (actionKeyLabel); say it when it is not the key column's, so table and bar agree.
  const barKey = actionKeyLabel(bindings, action);
  const first = bindings[action][0];
  const differs = barKey !== undefined && first !== undefined && barKey !== codeLabel(first);
  const th = el('th', undefined, differs ? `${ACTION_LABELS[action]} (bar: ${barKey})` : ACTION_LABELS[action]);
  th.scope = 'row';
  tr.append(th);
  for (let slot = 0; slot < SLOTS_PER_ACTION; slot++) {
    const code = bindings[action][slot];
    const btn = el('button', 'menuButton');
    btn.append(code === undefined ? 'None' : asWritten(el('span', undefined, codeLabel(code))));
    btn.type = 'button';
    btn.id = `bind-${action}-${String(slot)}`;
    btn.setAttribute(
      'aria-label',
      `${ACTION_LABELS[action]}, ${slot === 0 ? 'key' : 'alternate key'}: ${code === undefined ? 'none' : codeLabel(code)}. Activate to change.`,
    );
    btn.addEventListener('click', () => {
      startCapture(action, slot, btn);
    });
    const td = el('td');
    td.append(btn);
    tr.append(td);
  }
  return tr;
}

/** Conflict: say so, and offer to move the key instead of silently stealing it. */
function offerMove(s: Session, e: KeyboardEvent, withAction: GameAction, id: string): void {
  if (s.capture === null) return;
  const { action: a, slot: sl } = s.capture;
  const owner = ACTION_LABELS[withAction];
  s.status.textContent = `${codeLabel(e.code)} is already used by ${owner}.`;
  const move = el('button', 'menuButton', `Move ${codeLabel(e.code)} to ${ACTION_LABELS[a]}`);
  move.type = 'button';
  move.addEventListener('click', () => {
    s.bindings = bindSteal(s.bindings, a, sl, e.code);
    s.save();
    s.status.textContent = `${ACTION_LABELS[a]} is now ${codeLabel(e.code)}; ${owner} lost that key.`;
    move.remove();
    s.finish(id);
  });
  s.status.append(' ', move);
  s.finish(null);
  move.focus();
}

/**
 * Firefox clicks on Space's keyup whatever became of the keydown, and the focus moves on the keydown: the release must not
 * press the button that now has it (the capture again, or "Move Space to ..." before the player chose it). A release lost to
 * a window switch never comes, so a new press of Space ends the wait.
 */
function cancelSpaceRelease(): void {
  const done = (): void => {
    window.removeEventListener('keyup', onUp, true);
    window.removeEventListener('keydown', onDown, true);
  };
  const onUp = (e: KeyboardEvent): void => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    done();
  };
  const onDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && !e.repeat) done();
  };
  window.addEventListener('keyup', onUp, true);
  window.addEventListener('keydown', onDown, true);
}

function captureKey(s: Session, e: KeyboardEvent, id: string): void {
  // Tab leaves capture mode and moves focus on as usual, so the capture is never a keyboard trap.
  if (e.code === 'Tab') {
    s.status.textContent = CANCELLED;
    s.finish(id);
    return;
  }
  if (isShortcut(e)) return;
  // Capture phase: nothing else (router Escape, game keys) may react while a key is being chosen.
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat || s.capture === null) return;
  if (e.code === 'Space') cancelSpaceRelease();
  if (e.code === 'Escape') {
    s.status.textContent = CANCELLED;
    s.finish(id);
    return;
  }
  if ((e.code === 'Backspace' || e.code === 'Delete') && s.capture.slot > 0) {
    s.bindings = clearAlternate(s.bindings, s.capture.action);
    s.save();
    s.status.textContent = `${ACTION_LABELS[s.capture.action]} alternate key cleared.`;
    s.finish(id);
    return;
  }
  const { action, slot } = s.capture;
  const r = tryBind(s.bindings, action, slot, e.code);
  // The only key of an action cannot also be its alternate: nothing changes, so do not report a new key.
  if (r.ok && s.bindings[action].includes(e.code) && r.bindings[action][slot] !== e.code) {
    s.status.textContent = `${codeLabel(e.code)} is already the key for ${ACTION_LABELS[action]}. Its alternate key is unchanged.`;
    s.finish(id);
  } else if (r.ok) {
    s.bindings = r.bindings;
    s.save();
    s.status.textContent = `${ACTION_LABELS[s.capture.action]} is now ${codeLabel(e.code)}.`;
    s.finish(id);
  } else if (r.reason === 'reserved') {
    const name = e.code === 'Unidentified' ? '' : codeLabel(e.code);
    s.status.textContent = `${name || 'That key'} cannot be used. Press another key, or Escape to cancel.`;
  } else {
    offerMove(s, e, r.with, id);
  }
}

function actionButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
  const btn = el('button', 'menuButton', label);
  btn.type = 'button';
  btn.id = id;
  btn.addEventListener('click', onClick);
  return btn;
}

/** Said when a capture ends with no new key, so its prompt does not stay up. */
const CANCELLED = 'Cancelled.';

export const RESET_STATUS = 'Key bindings reset to defaults.';

/** The preset binds places on the keyboard; these name them by what this keyboard prints there. */
const letters = (...keys: string[]): string => keys.map((k) => codeLabel(`Key${k}`)).join(' ');
const MARK_NAMES: Readonly<Record<string, string>> = { ';': 'Semicolon', ',': 'Comma' };
const markName = (code: string): string => MARK_NAMES[codeLabel(code)] ?? codeLabel(code);

export function presetStatus(): string {
  return `Fighting-game layout applied: attacks on ${letters('J', 'K', 'L')} and ${letters('U', 'I', 'O')}, Tag on ${letters('N', 'M')}, Trap on ${letters('P')}, Cleanse on ${markName('Semicolon')} or ${markName('Comma')}. Reset to defaults brings the number keys back.`;
}

/** Pure: the prompt shown (status line and aria-label) while a key is being captured. */
export function capturePrompt(action: GameAction): string {
  return `Press the new key for ${ACTION_LABELS[action]}. Escape cancels.`;
}

function startCapture(s: Session, btn: HTMLElement, action: GameAction, slot: number, setStop: (stop: () => void) => void): void {
  s.capture = { action, slot };
  btn.textContent = 'Press a key...';
  btn.setAttribute('aria-label', capturePrompt(action));
  btn.classList.add('keyCapturing');
  s.status.textContent = capturePrompt(action);
  const id = btn.id;
  const onKey = (e: KeyboardEvent): void => {
    captureKey(s, e, id);
  };
  window.addEventListener('keydown', onKey, true);
  setStop(() => {
    window.removeEventListener('keydown', onKey, true);
  });
}

/** A button that replaces all bindings, saves, says `text` and leaves capture mode. */
function presetButton(s: Session, id: string, label: string, text: string, next: () => Bindings): HTMLButtonElement {
  return actionButton(id, label, () => {
    s.bindings = next();
    s.save();
    s.status.textContent = text;
    s.finish(null);
  });
}

export function keyBindingsScreen(store?: SaveStore): Screen {
  let node: HTMLElement | null = null;
  let stopCapture: (() => void) | null = null;
  let padSection: PadSection | null = null;
  let unwatch: (() => void) | null = null;
  return {
    mount(container) {
      const page = el('div', 'menuPage');
      node = page;
      appendHeader(page);
      const status = statusEl('div', 'menuStatus');
      const assistNote = statusEl('div');
      const table = bindingTableShell();
      const body = el('tbody');
      table.append(body);

      // With a store the bindings in use (set from the real save at start-up) are the truth; the localStorage
      // mirror may be stale or empty and a rebind would then wipe the player's other custom keys.
      if (!store) setBindings(bindingsFromSave(readLocal()));
      const s: Session = {
        // Never a copy kept here: a second tab may change the keys while this screen is open (bindings.ts).
        get bindings() {
          return getBindings();
        },
        set bindings(next) {
          setBindings(next);
        },
        capture: null,
        status,
        save: () => {
          void persist(store, s.bindings).then((ok) => {
            if (!ok) status.append(NOT_SAVED_NOTE);
          });
        },
        finish: (focusId) => {
          padSection?.cancel();
          stopCapture?.();
          stopCapture = null;
          s.capture = null;
          render();
          if (focusId !== null) document.getElementById(focusId)?.focus();
        },
      };

      const begin = (action: GameAction, slot: number, btn: HTMLElement): void => {
        let target = btn;
        padSection?.cancel();
        if (stopCapture !== null) {
          // Switching from another capture: finish it with a re-render so its button reads its real label again.
          s.finish(null);
          target = document.getElementById(btn.id) ?? btn;
          // The pressed button was rebuilt with the rest: the keyboard goes to the new one, not to the page.
          target.focus({ preventScroll: true });
        }
        startCapture(s, target, action, slot, (stop) => {
          stopCapture = stop;
        });
      };
      const rows = (): HTMLTableRowElement[] => GAME_ACTIONS.map((action) => bindingRow(s.bindings, action, begin));
      const render = (): void => {
        body.replaceChildren(...rows());
        showAssistKeyNote(assistNote, s.bindings);
      };
      // A second tab's rebind is already in the live bindings (bindings.ts listens first): write it into the table.
      unwatch = watchStoredKey(SAVE_KEY, () => {
        relabelRows(body, rows());
        showAssistKeyNote(assistNote, s.bindings);
      });

      const reset = presetButton(s, 'resetBindings', 'Reset to defaults', RESET_STATUS, resetBindings);
      const sf = presetButton(s, 'presetFighting', `Fighting-game layout (${letters('J', 'K', 'L')}, ${letters('U', 'I', 'O')}, ${letters('N', 'M')})`, presetStatus(), () => SF_PRESET_BINDINGS);

      let system = fixedKeysTable();
      // The pause button is rebindable just below, so the fixed rows are redrawn with each gamepad change.
      const redrawSystem = (): void => {
        const next = fixedKeysTable();
        system.replaceWith(next);
        system = next;
      };
      // Lazy: the gamepad section is its own chunk, fetched when this screen opens (keeps the menu entry small).
      const padSlot = el('div');
      void retryLoad(() => import('./pad-bindings-section')).then((m) => {
        if (!padSlot.isConnected) return;
        padSection = m.padBindingsSection(() => {
          if (stopCapture === null) return;
          status.textContent = CANCELLED;
          s.finish(null);
        }, redrawSystem);
        padSlot.append(padSection.node);
      }, () => {
        const failed = statusEl('p');
        const words = 'This part could not load. Reload the page.';
        announceLater(failed, reloadAdvice(words));
        followConnection(failed, words);
        padSlot.append(failed, reloadButton());
      });

      page.append(table, sf, ' ', reset, status, assistNote, el('h2', undefined, 'Other controls'), system, padSlot);
      render();
      container.append(page);
    },
    unmount() {
      unwatch?.();
      unwatch = null;
      padSection?.dispose();
      padSection = null;
      stopCapture?.();
      stopCapture = null;
      node?.remove();
      node = null;
    },
  };
}
