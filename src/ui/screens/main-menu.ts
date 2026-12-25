import { migrate, objectivesMet } from '@core/menu-index';
import type { SaveV2 } from '@core/menu-index';
import { el, navigateHash } from '../dom';
import { installTabWrap } from '../tab-wrap';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { practicePointerWanted, retirePracticePointer, watchLessonVisits } from '../../game/platform/practice-pointer';
import { showMenuVersionStamp, versionStamp } from '../version';
import type { ScreenFactory } from './screen';
import '../styles/menu-pointer.css';

interface MenuState {
  readonly garrison: boolean;
  readonly settings: boolean;
  readonly objectives: boolean;
  readonly newObjectives: boolean;
}

/**
 * Enable rules from legacy updateGarrisonsLink/SettingsLink/ObjectivesLink.
 * Legacy getGameState never returns null (it falls back to chapter 0), so settings is always on.
 */
export function menuState(save: SaveV2 | null): MenuState {
  const started = save !== null && save.chapter !== 0;
  return {
    garrison: save !== null && save.garrison.length > 0,
    settings: true,
    objectives: started,
    newObjectives: started && objectivesMet(save),
  };
}

interface MenuItem {
  readonly label: string;
  readonly route: string;
  /** One plain-words line under the label (CSS ::after from data-sub; read by screen readers via aria-describedby). */
  readonly sub: string;
  readonly enabled: (s: MenuState) => boolean;
}

const always = (): boolean => true;

export const MENU_ITEMS: readonly MenuItem[] = [
  { label: 'World Tour', route: 'tour', sub: 'Three heroes, nine fights in a row', enabled: always },
  { label: 'Versus', route: 'arcade', sub: 'One match: the computer, or a friend at this keyboard', enabled: always },
  { label: 'Online', route: 'online', sub: 'One match against a friend over the internet', enabled: always },
  { label: 'Settings', route: 'settings', sub: 'Sound, controls and display', enabled: (s) => s.settings },
  { label: 'Help', route: 'help', sub: 'How to play', enabled: always },
];

export function loadSave(storage: Pick<Storage, 'getItem'>): SaveV2 | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const r = migrate(parsed);
    return r.ok ? r.value : null;
  } catch {
    return null;
  }
}

export interface MainMenuDeps {
  /** The save for the enable rules; may be async (SaveStore). A rejected or failed load counts as no save. */
  readonly load: () => SaveV2 | null | Promise<SaveV2 | null>;
  readonly navigate: (route: string) => void;
}

export function browserMainMenuDeps(): MainMenuDeps {
  const store = createSaveStore(() => Date.now());
  return {
    load: () => store.load().then((r) => (r.ok ? r.value : null), () => null),
    navigate: navigateHash,
  };
}

/** A line under the entries for a new player: Practice is otherwise behind Help. Not one of the menu's entries. */
function practicePointer(): HTMLElement {
  const line = el('p', 'menuPracticePointer');
  const link = el('a', undefined, 'Practice');
  link.href = '#tutorial';
  line.append('New here? ', link, ' teaches the moves.');
  return line;
}

export function mainMenuScreen(deps?: MainMenuDeps): ScreenFactory {
  // The router builds its screens once at start-up, so a lesson opened before the menu was ever shown is seen too.
  watchLessonVisits();
  return () => {
    let node: HTMLElement | null = null;
    let removeShowcase: (() => void) | null = null;
    let alive = false;
    let removeTabWrap: (() => void) | null = null;
    return {
      mount(container) {
        const d = deps ?? browserMainMenuDeps();
        // First paint uses the no-save state; the entries refresh once the SaveStore answers (the localStorage mirror can be stale).
        const state = menuState(null);
        const rows: { btn: HTMLButtonElement; item: MenuItem }[] = [];
        const page = el('div', 'menuPage');
        page.append(el('h1', 'heading', 'Taming the Elements'));
        const list = el('ul', 'mainMenuList');
        for (const item of MENU_ITEMS) {
          const on = item.enabled(state);
          const li = el('li');
          li.dataset.route = item.route;
          // A native button: Tab-focusable, Enter and Space activate, and disabled entries are announced as such.
          const btn = el('button', on ? 'clickable' : 'notClickableYet', item.label);
          btn.type = 'button';
          rows.push({ btn, item });
          btn.disabled = !on;
          // Every entry carries a plain-words subline: drawn by CSS from data-sub, announced via aria-describedby. The name stays the bare label.
          btn.dataset.sub = item.sub;
          btn.setAttribute('aria-label', item.label);
          const subId = `menuSub-${item.route}`;
          const subEl = el('span', 'srOnly', item.sub);
          subEl.id = subId;
          btn.setAttribute('aria-describedby', subId);
          // Online is the one featured (gold) entry; Play keeps first focus; Settings and Help are the quiet two-up row.
          if (item.route === 'online') btn.classList.add('menuFeatured');
          if (item.route === 'settings' || item.route === 'help') li.classList.add('menuMinor');
          btn.addEventListener('click', () => {
            if (!btn.disabled) d.navigate(item.route);
          });
          li.append(btn, subEl);
          list.append(li);
        }
        page.append(list);
        const pointer = practicePointerWanted() ? practicePointer() : null;
        if (pointer) page.append(pointer);
        // Keyboard-first players: focus the first usable entry, so Enter or Space activates it straight away (arrow keys / Tab move on).
        const first = list.querySelector<HTMLButtonElement>('button:not(:disabled)');
        if (first) queueMicrotask(() => { first.focus({ preventScroll: true }); });
        if (showMenuVersionStamp(import.meta.env)) {
          const footer = el('div', 'versionStamp', versionStamp(import.meta.env));
          footer.id = 'versionStamp';
          page.append(footer);
        }
        container.append(page);
        node = page;
        // Tab wraps inside the menu (the entries, then the pointer's link): the ends never fall to the BODY stop.
        removeTabWrap = installTabWrap(() => page, 'button, a[href]');
        // Decorative hero layer, its own lazy chunk (aria-hidden, no pointer, no focus; WP M1).
        alive = true;
        void Promise.resolve()
          .then(() => d.load())
          .catch((): null => null)
          .then((save) => {
            if (!alive) return;
            // A player who cleared the World Tour before the pointer existed is not new.
            if ((save?.tourClears ?? 0) > 0) {
              retirePracticePointer();
              pointer?.remove();
            }
            const next = menuState(save);
            for (const { btn, item } of rows) {
              const on = item.enabled(next);
              btn.disabled = !on;
              btn.className = on ? 'clickable' : 'notClickableYet';
              if (item.route === 'online') btn.classList.add('menuFeatured');
            }
          });
        void import('./menu-showcase')
          .then((m) => {
            if (alive) removeShowcase = m.mountShowcase(container);
          })
          .catch((err: unknown) => {
            console.warn('menu showcase failed to load', err);
          });
      },
      unmount() {
        alive = false;
        removeTabWrap?.();
        removeTabWrap = null;
        removeShowcase?.();
        removeShowcase = null;
        node?.remove();
        node = null;
      },
    };
  };
}
