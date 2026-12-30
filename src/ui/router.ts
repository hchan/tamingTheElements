import { followConnection, reloadAdvice, reloadButton } from '../game/platform/reload-advice';
import { backLink, el, navigateHash } from './dom';
import { installDoubleClickGuard } from './double-click';
import { entryState } from './history-entry';
import { installTabWrap } from './tab-wrap';
import { installPadNav } from './pad-nav';
import { focusHeading, installMenuKeys, noteRouteChange, returnRoute } from './keyboard';
import { settingsScreen } from './screens/settings';
import { mainMenuScreen } from './screens/main-menu';
import type { Screen, ScreenFactory } from './screens/screen';
import { helpScreen } from './screens/help';
import { aboutScreen } from './screens/about';
import { guideScreen } from './screens/guide-lazy';
import { keyBindingsScreen } from './screens/key-bindings';
import { raceScreen } from './screens/race';
import { wikiScreen } from './screens/wiki';
import { garrisonScreen } from './screens/garrison';
import { gameMasterScreen } from './screens/game-master';
import { characterDetailsScreen } from './screens/character-details';
import { defeatScreen, victoryScreen } from './screens/results';

export const ROUTE_NAMES = [
  'main',
  'newGame',
  'garrison',
  'settings',
  'currentObjectives',
  'about',
  'storyMode',
  'wiki',
  'keyBindings',
  'battleground',
  'loading',
  'victory',
  'defeat',
  'exit',
  'race',
  'gameMaster',
  'character',
  'replay',
  'arcade',
  'online',
  'tour',
  'help',
  'guide',
  'tutorial',
  'training',
] as const;
type RouteName = (typeof ROUTE_NAMES)[number];

export interface ResolvedRoute {
  readonly name: RouteName;
  readonly param: string | null;
}

const MAIN: ResolvedRoute = { name: 'main', param: null };
const RACE_PREFIX = '#race_';
const CHARACTER_PREFIX = '#character_';
const RACE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Explicit allow-list checked with Set.has, so prototype keys like __proto__ never match. */
const PLAIN_ROUTES: ReadonlySet<string> = new Set<RouteName>(
  ROUTE_NAMES.filter(
    (n) =>
      n !== 'race' &&
      n !== 'character' &&
      n !== 'main' &&
      (n !== 'gameMaster' || import.meta.env.DEV || import.meta.env.MODE === 'test'),
  ),
);

/** Neutral address-bar names for routes whose internal names are mode words; the old names still resolve and are rewritten. */
const CANONICAL_HASH: Readonly<Partial<Record<RouteName, string>>> = { arcade: 'versus', tour: 'play' };
const HASH_ALIASES: Readonly<Record<string, RouteName>> = { versus: 'arcade', play: 'tour' };

/** The address-bar fragment for a route (neutral name where the internal one is a mode word). */
export function routeHash(name: string): string {
  return `#${CANONICAL_HASH[name as RouteName] ?? name}`;
}

/** Pure hash resolution. Unknown, empty or prototype-ish hashes go to the main menu. */
export function resolveRoute(hash: string): ResolvedRoute {
  if (hash.startsWith(RACE_PREFIX)) {
    const id = hash.slice(RACE_PREFIX.length);
    return RACE_ID.test(id) ? { name: 'race', param: id } : MAIN;
  }
  if (hash.startsWith(CHARACTER_PREFIX)) {
    const id = hash.slice(CHARACTER_PREFIX.length);
    return RACE_ID.test(id) ? { name: 'character', param: id } : MAIN;
  }
  const name = hash.startsWith('#') ? hash.slice(1) : hash;
  // `#tutorial?hero=<slug>` is the per-hero drill: the screen reads the query itself.
  if (name.startsWith('tutorial?')) return { name: 'tutorial', param: null };
  // `#replay?...` carries a parameter the replay screen reads from the fragment itself.
  if (name.startsWith('replay?')) return { name: 'replay', param: null };
  if (Object.hasOwn(HASH_ALIASES, name)) return { name: HASH_ALIASES[name] as RouteName, param: null };
  if (PLAIN_ROUTES.has(name)) return { name: name as RouteName, param: null };
  return MAIN;
}

/** Placeholder screen until each menu is ported. */
function placeholderScreen(title: string): ScreenFactory {
  return (param) => {
    let node: HTMLElement | null = null;
    return {
      mount(container) {
        node = el('div', 'menuPage');
        node.append(el('h1', 'heading', param === null ? title : `${title}: ${param}`), backLink());
        container.append(node);
      },
      unmount() {
        node?.remove();
        node = null;
      },
    };
  };
}

export const APP_TITLE = 'Taming the Elements';

const ROUTE_TITLES: Readonly<Record<RouteName, string>> = {
  main: 'Main Menu',
  newGame: 'New Game',
  garrison: 'Garrison',
  settings: 'Settings',
  currentObjectives: 'Current Objectives',
  about: 'About',
  storyMode: 'Story Mode',
  wiki: 'Wiki',
  keyBindings: 'Key Bindings',
  battleground: 'Battleground',
  loading: 'Battle',
  victory: 'Results',
  defeat: 'Defeat',
  exit: 'Exit',
  race: 'Race Details',
  gameMaster: 'Game Master',
  character: 'Character Details',
  replay: 'Replay Viewer',
  arcade: 'Versus',
  online: 'Online',
  tour: 'World Tour',
  help: 'Help',
  guide: 'Guide',
  tutorial: 'Practice',
  training: 'Training',
};

/** Document title for a route, so each screen is named in the tab and to screen readers. */
export function routeTitle(name: RouteName): string {
  return name === 'main' ? APP_TITLE : `${ROUTE_TITLES[name]} - ${APP_TITLE}`;
}

export type ScreenTable = Readonly<Record<RouteName, ScreenFactory>>;

export function defaultScreens(): ScreenTable {
  return {
    main: mainMenuScreen(),
    newGame: placeholderScreen('New Game'),
    garrison: garrisonScreen(),
    settings: () => settingsScreen(),
    currentObjectives: placeholderScreen('Current Objectives'),
    about: aboutScreen,
    storyMode: placeholderScreen('Story Mode'),
    wiki: wikiScreen,
    keyBindings: () => keyBindingsScreen(),
    battleground: placeholderScreen('Battleground'),
    loading: placeholderScreen('Loading'),
    victory: victoryScreen,
    defeat: defeatScreen,
    exit: placeholderScreen('Exit'),
    race: raceScreen,
    // Statically removed from production builds; the route is also unreachable there (see PLAIN_ROUTES).
    gameMaster:
      import.meta.env.DEV || import.meta.env.MODE === 'test' ? () => gameMasterScreen() : placeholderScreen('Not available'),
    character: characterDetailsScreen(),
    replay: placeholderScreen('Replay viewer'),
    // The app wires the lazy Arcade Versus screen (src/game/app/main.ts); it is opt-in (Settings or `?ff=arcade`).
    arcade: placeholderScreen('Versus'),
    // The app wires the lazy online screen (src/game/app/online-quick.ts).
    online: placeholderScreen('Online'),
    // The app wires the lazy World Tour screen (src/game/app/tour.ts); opt-in like Arcade.
    tour: placeholderScreen('World Tour'),
    help: helpScreen,
    guide: guideScreen,
    // The app wires the lazy how-to-play screen (src/game/app/tutorial.ts).
    tutorial: placeholderScreen('Practice'),
    // The app wires the lazy training page (src/game/app/training.ts).
    training: placeholderScreen('Training'),
  };
}

export const SCREEN_FAILED_TITLE = 'Something went wrong';
const SCREEN_FAILED_TEXT = 'This page could not open. Reload the page, or go back to the menu.';

/** In place of a screen that threw: words and a way out instead of a blank or half-built page. */
function failedPage(): HTMLElement {
  const node = el('div', 'menuPage');
  node.setAttribute('role', 'alert');
  const back = backLink('#main', 'menuButton');
  back.textContent = 'Back to menu';
  const words = el('p', undefined, reloadAdvice(SCREEN_FAILED_TEXT));
  followConnection(words, SCREEN_FAILED_TEXT);
  node.append(el('h1', 'heading', SCREEN_FAILED_TITLE), words, reloadButton(), back);
  return node;
}

/** Mounts the screen for the current hash and follows hashchange. Returns a stop function. */
export function startRouter(
  container: HTMLElement,
  screens: ScreenTable = defaultScreens(),
): () => void {
  let active: Screen | null = null;
  let current: RouteName = 'main';
  /** Nothing came before the first screen: an address opened on a fresh page was not opened from the main menu. */
  let shown = false;
  /** A screen that will not close must not hold the player on it: its page is cleared by hand. */
  const leave = (): void => {
    const was = active;
    active = null;
    try {
      was?.unmount();
    } catch (e) {
      console.error('a page could not close', e);
      container.replaceChildren();
    }
  };
  const show = (): void => {
    const route = resolveRoute(window.location.hash);
    // Memory forgets what was opened from where on a reload; the history entry still says.
    const { openedFrom: kept, watched } = entryState();
    // An entry that says where it was opened from wins over the screen just left: browser Back can land here from anywhere.
    if (typeof kept === 'string') noteRouteChange(kept, route.name);
    else if (shown) noteRouteChange(current, route.name);
    shown = true;
    current = route.name;
    // Old #arcade / #tour links keep working, but the address bar shows the neutral name.
    if (CANONICAL_HASH[route.name] !== undefined && window.location.hash !== routeHash(route.name)) {
      window.history.replaceState(null, '', routeHash(route.name));
    }
    const openedFrom = returnRoute(route.name, '');
    const state = { ...(openedFrom !== '' && { openedFrom }), ...(route.name === 'replay' && watched !== undefined && { watched }) };
    if (Object.keys(state).length > 0) window.history.replaceState(state, '');
    else if (window.history.state !== null) window.history.replaceState(null, '');
    leave();
    // Test builds only (statically removed from production): the e2e hook waits on this, as `hashchange` fires before the mount.
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') delete container.dataset.mountedRoute;
    try {
      active = screens[route.name](route.param);
      active.mount(container);
    } catch (e) {
      console.error(`the ${route.name} page could not open`, e);
      leave();
      const node = failedPage();
      container.replaceChildren(node);
      active = { mount: () => undefined, unmount: () => { node.remove(); } };
    }
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') container.dataset.mountedRoute = window.location.hash;
    document.title = routeTitle(route.name);
    // A new page starts at the top: the previous route's scroll offset must not hide this page's heading and first rows.
    window.scrollTo(0, 0);
    focusHeading(container);
  };
  window.addEventListener('hashchange', show);
  const removeKeys = installMenuKeys(document, () => current, navigateHash);
  const removeGuard = installDoubleClickGuard(document);
  // Backstop for every route (About, Guide, Garrison, Wiki, Key Bindings, ...): Tab wraps inside the screen and never falls to the BODY stop.
  const removeTab = installTabWrap(() => container);
  // Before the first screen: its poll must run ahead of the hero picker's in every frame.
  const removePad = installPadNav(document);
  show();
  return () => {
    window.removeEventListener('hashchange', show);
    removeKeys();
    removeGuard();
    removeTab();
    removePad();
    leave();
  };
}
