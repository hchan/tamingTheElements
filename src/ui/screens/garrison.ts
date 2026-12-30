import { seedSfc32 } from '@core/menu-index';
import type { SaveV2 } from '@core/menu-index';
import { announceLater, backLink, el, navigateHash, statusEl } from '../dom';
import { showNotice } from '../in-page-dialog';
import { focusHeading } from '../keyboard';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { createPortalFx, type PortalFx } from './portal-fx';
import { followSave, focusAgain } from './follow-save';
import type { ScreenFactory } from './screen';
import {
  EMPTY_SELECTION,
  buildMatchSetup,
  buttonStates,
  displayOrder,
  orderNumber,
  rowView,
  toggleSelection,
} from './garrison-model';
import type { MatchMode, MatchSetup, Selection } from './garrison-model';

/** The save could not be read: not the same as an empty roster. */
export interface LoadFailure {
  readonly loadFailed: true;
}

export interface GarrisonDeps {
  /** Reads the real save (the IndexedDB store, not the local-storage mirror); null when absent, a LoadFailure (or a rejection) when unreadable. */
  readonly load: () => Promise<SaveV2 | LoadFailure | null>;
  readonly navigate: (route: string) => void;
  readonly alert: (message: string) => void;
  /** Seed for the opponent draw; the platform supplies it (core never reads a clock). */
  readonly seed: () => number;
  readonly onMatch: (setup: MatchSetup) => void;
  /** CSS background-image value for a character sprite key. */
  readonly avatarUrl: (sprite: string) => string;
  /** Tester mode "3-hero team": pick 1 to 3 heroes in any chapter. */
  readonly testerTeam?: () => boolean;
}

/** Why a mode cannot start yet, as an in-page dialog (a gamepad cannot answer the browser's alert box). */
export function showTeamNotice(message: string): void {
  void showNotice('Team not ready', message);
}

/** CSS background-image for a character's map sprite (Vite base aware; the files live under assets/img/map). */
export function avatarCss(sprite: string): string {
  return `url("${import.meta.env.BASE_URL}assets/img/map/${encodeURIComponent(sprite)}.png")`;
}

const FAILED: LoadFailure = { loadFailed: true };

function browserDeps(): GarrisonDeps {
  const store = createSaveStore(() => Date.now());
  return {
    load: () =>
      store.load().then(
        (r): SaveV2 | LoadFailure | null => (r.ok ? r.value : FAILED),
        (): LoadFailure => FAILED,
      ),
    navigate: navigateHash,
    alert: showTeamNotice,
    seed: () => Math.floor(Math.random() * 0x100000000),
    onMatch: () => undefined,
    avatarUrl: avatarCss,
  };
}

const BUTTONS: readonly { mode: MatchMode; id: string; label: string }[] = [
  { mode: 'battle', id: 'enterBattlegroundContainer', label: 'Enter Battleground' },
  { mode: 'practice', id: 'enterPracticeContainer', label: 'Practice' },
  { mode: 'portal', id: 'enterPortalContainer', label: 'Enter Portal' },
];

type GarrisonRow = ReturnType<typeof displayOrder>[number];

/** The parts of a save this screen draws. */
function listKey(save: SaveV2 | null): string {
  return JSON.stringify(save === null ? null : [save.chapter, save.garrisonSortOrder, save.garrison.map((g) => [g.id, g.characterName, g.experience])]);
}

/** The battle-order slot list: one li per slot, filled from the selection. */
function fillSlots(slots: HTMLElement, rows: readonly GarrisonRow[], sel: Selection, slotCount: number): void {
  slots.replaceChildren();
  for (let i = 0; i < slotCount; i++) {
    const who = rows.find((g) => g.id === sel.order[i]);
    const li = el('li', who === undefined ? 'teamSlot emptySlot' : 'teamSlot');
    li.append(el('b', undefined, `Slot ${String(i + 1)}`), el('span', undefined, who?.characterName ?? 'Empty - pick a hero below'));
    slots.append(li);
  }
}

/** One hero row: a keyboard-operable toggle button. */
function buildRow(entry: GarrisonRow, sel: Selection, d: GarrisonDeps, toggleRow: (id: string) => void): HTMLElement {
  const v = rowView(entry);
  const n = orderNumber(sel, v.id);
  const row = el('div', n === null ? 'garrisonRow' : 'garrisonRow selectedGarrisonRow');
  row.id = v.id;
  row.dataset['element'] = v.element;
  // A keyboard-operable toggle: Tab to focus, Enter or Space to select, named by its visible text (name, level, XP, element, battle order).
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-pressed', String(n !== null));
  const avatar = el('div', 'garrisonAvatar');
  avatar.style.backgroundImage = d.avatarUrl(v.sprite);
  avatar.setAttribute('aria-hidden', 'true');
  const info = el('div', 'garrisonInfoDiv');
  info.append(
    el('div', 'garrisonName', v.name),
    el('div', undefined, `Level ${String(v.level)}`),
    el('div', undefined, `XP ${String(v.xp)}`),
    el('div', `elementBadge element-${v.element}`, v.element),
  );
  // The slot number is text, so a selection never depends on the row's colour.
  const order = el('div', 'battlegroundOrderContainer', n === null ? '' : `Slot ${String(n)}`);
  if (n === null) order.hidden = true;
  row.append(avatar, info, order);
  const toggle = (): void => {
    toggleRow(v.id);
  };
  row.addEventListener('click', toggle);
  row.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // Holding the key auto-repeats; only the first press toggles.
      if (e.repeat) return;
      toggle();
    }
  });
  return row;
}

/** The Enter-battleground / portal buttons for the current selection. */
function buildButtons(
  states: ReturnType<typeof buttonStates>,
  d: GarrisonDeps,
  save: SaveV2,
  sel: Selection,
  testerTeam: boolean,
  fxs: PortalFx[],
): HTMLButtonElement[] {
  const out: HTMLButtonElement[] = [];
  for (const b of BUTTONS) {
    if (b.mode === 'portal' && !states.portalVisible) continue;
    const s = states[b.mode];
    const portal = b.mode === 'portal';
    const ready = s.enabled ? (portal ? 'readyToEnterPortal' : 'readyToEnterBattleground') : undefined;
    const btn = el('button', ready, b.label);
    btn.type = 'button';
    btn.id = b.id;
    // Not-ready modes stay focusable (a click explains why) but are announced as unavailable, not only styled.
    if (!s.enabled) btn.setAttribute('aria-disabled', 'true');
    if (portal) {
      // Legacy ChaoticFire: an ember canvas behind the label, animated while hovered or focused.
      const canvas = el('canvas');
      canvas.id = 'enterPortalCanvas';
      canvas.setAttribute('aria-hidden', 'true');
      btn.prepend(canvas);
      fxs.push(createPortalFx({ canvas: canvas, target: btn }));
    }
    btn.addEventListener('click', () => {
      if (s.message !== null) {
        d.alert(s.message);
        return;
      }
      const setup = buildMatchSetup(b.mode, save, sel, seedSfc32(d.seed(), 'meta'), testerTeam);
      if (setup === null) return;
      d.onMatch(setup);
      d.navigate('loading');
    });
    out.push(btn);
  }
  return out;
}

export function garrisonScreen(deps?: GarrisonDeps): ScreenFactory {
  return () => {
    let node: HTMLElement | null = null;
    const fxs: PortalFx[] = [];
    let unfollow: (() => void) | undefined;
    let picked: Selection = EMPTY_SELECTION;
    /** What the list on screen was built from; null until a save has been shown. */
    let shown: string | null = null;
    return {
      mount(container) {
        const d = deps ?? browserDeps();
        const page = el('div', 'menuPage');
        node = page;
        container.append(page);
        page.append(el('h1', 'heading', 'Garrison'));
        const start = (): void => {
          page.setAttribute('aria-busy', 'true');
          const loading = el('div', undefined, 'Loading heroes...');
          loading.setAttribute('role', 'status');
          page.append(loading);
          // Drop the result when the screen was unmounted while the save was loading.
          void d.load().catch((): LoadFailure => FAILED).then((save) => {
            if (node !== page) return;
            loading.remove();
            page.setAttribute('aria-busy', 'false');
            if (save !== null && 'loadFailed' in save) {
              const status = statusEl('div');
              announceLater(status, 'Could not load your heroes. Try again.');
              status.id = 'loadStatus';
              const retry = el('button', undefined, 'Retry');
              retry.type = 'button';
              retry.addEventListener('click', () => {
                status.remove();
                retry.remove();
                back.remove();
                start();
                focusHeading(page); // the pressed button is gone
              });
              const back = backLink();
              page.append(status, retry, back);
              return;
            }
            showSave(d, page, save);
          });
        };
        start();
        unfollow = followSave(d.load, (save) => {
          if (node !== page || shown === null || (save !== null && 'loadFailed' in save) || listKey(save) === shown) return;
          focusAgain(page, () => {
            for (const fx of fxs.splice(0)) fx.dispose();
            for (const child of [...page.children].slice(1)) child.remove();
            showSave(d, page, save);
          });
        });
      },
      unmount() {
        unfollow?.();
        for (const fx of fxs.splice(0)) fx.dispose();
        node?.remove();
        node = null;
      },
    };

    function showSave(d: GarrisonDeps, page: HTMLElement, save: SaveV2 | null): void {
        const back = backLink();
        shown = listKey(save);
        if (save === null || save.garrison.length === 0) {
          page.append(el('div', undefined, 'No heroes yet.'), back);
          return;
        }
        const testerTeam = d.testerTeam?.() ?? false;
        // A pick survives a redraw as far as its heroes and the chapter's team size allow.
        const slotCount = save.chapter <= 2 && !testerTeam ? 1 : 3;
        let sel: Selection = { order: picked.order.filter((id) => save.garrison.some((g) => g.id === id)).slice(0, slotCount) };
        picked = sel;
        const rows = displayOrder(save);
        const table = el('div');
        table.id = 'garrisonTable';
        table.setAttribute('role', 'group');
        table.setAttribute('aria-label', 'Heroes: select up to the allowed number, in battle order');
        const slots = el('ol', 'teamSlots');
        slots.setAttribute('aria-label', 'Battle order');
        const buttons = el('div');
        page.append(slots, table, buttons, back);
        let refocus: string | null = null;

        const render = (): void => {
          table.replaceChildren();
          slots.replaceChildren();
          fillSlots(slots, rows, sel, slotCount);
          const toggleRow = (id: string): void => {
            sel = toggleSelection(sel, id, save.chapter, testerTeam);
            picked = sel;
            refocus = id;
            render();
          };
          for (const entry of rows) table.append(buildRow(entry, sel, d, toggleRow));
          for (const fx of fxs.splice(0)) fx.dispose();
          buttons.replaceChildren();
          const states = buttonStates(save.chapter, sel.order.length, testerTeam);
          for (const btn of buildButtons(states, d, save, sel, testerTeam, fxs)) buttons.append(btn);
          if (refocus !== null) {
            document.getElementById(refocus)?.focus();
            refocus = null;
          }
        };
        render();
    }
  };
}
