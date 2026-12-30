import type { TesterAwareStore, TesterSession } from '../../game/platform/tester/session';
import { askConfirm } from '../in-page-dialog';
import { mountTesterBadge } from './badge';
import { mountBenchPanel } from './bench-panel';
import { advanceKonami, KONAMI } from './code';
import { closeTesterPanel, openTesterPanel } from './panel';

interface TesterUiDeps {
  readonly session: TesterSession;
  readonly store: TesterAwareStore;
  readonly now: () => number;
}

/** Opens the tester panel; set by `installTesterUi`, a no-op before that (and in unit tests of single screens). */
let opener: (fullCheat: boolean) => void = () => undefined;

/** `fullCheat` also applies the Full cheat preset (the menu's Cheats button does, on first enable). */
export function requestOpenTesterPanel(fullCheat = false): void {
  opener(fullCheat);
}

/** True on the main menu route (the only place the key sequence counts). */
export function onMainMenu(hash: string): boolean {
  return hash === '' || hash === '#' || hash === '#main';
}

function editable(target: EventTarget | null): boolean {
  const t = target as HTMLElement | null;
  const tag = t?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable === true;
}

function refresh(session: TesterSession): void {
  // Settings shows nothing the cheats edit, and drawing it again drops the choices not yet saved. Turning tester mode off
  // still redraws it, so its button reads Cheats again.
  if (session.enabled && window.location.hash === '#settings') return;
  // A fight is up (its pause screen is on the page): drawing the page again would throw the fight away.
  if (document.getElementById('pauseOverlay')) return;
  const held = document.activeElement;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  // The router gave the keyboard to the page it drew again; with the panel open it stays in the panel.
  if (held instanceof HTMLElement && held.closest('#testerPanel')) held.focus({ preventScroll: true });
}

/**
 * Mounts the TESTER MODE badge, the bench panel and the main-menu key-sequence listener, and wires the tester panel.
 * Everything stays hidden until the cheat code is entered (or `?cheats=1` in dev/test builds).
 */
export function installTesterUi(deps: TesterUiDeps): () => void {
  const { session, store, now } = deps;
  const open = (fullCheat = false): void => {
    openTesterPanel({ session, store, now, confirm: (m) => askConfirm('Keep cheat progress?', m, 'Overwrite save'), refresh: () => {
      refresh(session);
    }, fullCheat });
  };
  opener = open;
  const offBadge = mountTesterBadge(session, () => {
    open();
  });
  const offBench = mountBenchPanel(session);
  let progress = 0;
  const onKey = (e: KeyboardEvent): void => {
    if (!onMainMenu(window.location.hash) || editable(e.target) || session.enabled) {
      progress = 0;
      return;
    }
    progress = advanceKonami(progress, e.code);
    if (progress === KONAMI.length) {
      progress = 0;
      session.enable();
      refresh(session);
    }
  };
  window.addEventListener('keydown', onKey);
  return () => {
    closeTesterPanel();
    window.removeEventListener('keydown', onKey);
    offBadge();
    offBench();
    opener = () => undefined;
  };
}
