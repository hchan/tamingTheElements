import { SIM_VERSION, type SaveV2 } from '@core/menu-index';
import { el, navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { returnRoute } from '@ui/keyboard';
import '@ui/styles/main.css';
import '@ui/styles/menu-motion.css';
import '@ui/styles/idle-aura.css';
import { bindingsFromSave } from '@ui/screens/key-bindings';
import { applyA11y, applyUiScale, loadSave } from '@ui/screens/settings';
import { showCrashScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { applyTouchLayout } from '../platform/a11y/touch-layout';
import { applyPrefsToDocument, getPrefs } from '../platform/a11y/prefs';
import { getUiFlags } from '../platform/flags';
import { createReplayStore } from '../platform/storage/replay-store';
import { setBindings } from '../platform/input/bindings';
import { watchKeyLayout } from '../platform/input/key-layout';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { watchStoredKey } from '../platform/storage/watch-stored-key';
import { decideKeysMovedNote } from '../platform/input/keys-moved-note';
import { createSaveStore } from '../platform/storage/create-save-store';
import { notify } from '../platform/storage/notices';
import { finishPendingBindings, withKeyRecord } from '../platform/storage/pending-bindings';
import { SAVE_KEY, SAVE_UNREADABLE, isDamaged } from '../platform/storage/save-store';
import { createTesterStore, tester } from '../platform/tester/session';
import { installTesterUi } from '@ui/tester/install';
import { installTestHook } from '../platform/test-hook';
import { primeSfx, playMenuSfx } from '../audio/sfx';
import { installUiSfx } from '../audio/ui-sfx';
import { AppFlow } from './flow';
import { watchLoadingViews } from './loading-back';
import { mountNoticeBanner } from './notice-banner';
import { lazyScreen } from './lazy-screen';
import { lobbyDemoRoute, onlineRoute } from './online-route';

const root = document.getElementById('app');
const flags = getUiFlags(window.location.search);
// Tester mode (opt-in, per tab): while on, saves go to a throwaway slot unless "Keep cheat progress" is set.
if (flags.cheats) tester.enable();
const realStore = createSaveStore(() => Date.now());
const store = createTesterStore(realStore, tester, () => Date.now());

async function enterPlay(app: HTMLElement): Promise<void> {
  if (!detectWebgl(flags.forceNoWebgl)) {
    showWebglError(app);
    return;
  }
  applyUiScale(loadSave().displaySettings);
  app.replaceChildren();
  const game = el('div');
  game.id = 'game';
  app.append(game);
  // Phaser is loaded lazily so it stays in its own chunk and out of the menu path.
  try {
    const { createGame } = await import('../boot/phaser-config');
    if (flags.boardDemo) {
      const { newBoardRun } = await import('./board-run');
      createGame('game', false, false, newBoardRun(flags.seed ?? 1));
    } else {
      createGame('game', flags.arenaDemo, flags.cinematicDemo);
    }
  } catch (e) {
    showCrashScreen(app, 'The game could not start', e);
  }
}

/**
 * The first screen is set up from the localStorage mirror, which stays behind when localStorage is full. The store holds
 * the truth: apply its settings and keys when its save is another one. The later stamp is not the newer save: the device
 * clock may have been moved back. `keepKeys` keeps a key change still being written.
 * A save the store cannot read is said here.
 */
function catchUpWithStore(applied: SaveV2, keepKeys: boolean): void {
  void store
    .load()
    .then((r) => {
      if (!r.ok) {
        if (isDamaged(r.error)) notify(SAVE_UNREADABLE);
        return;
      }
      if (r.value.savedAt === applied.savedAt) return;
      const save = keepKeys ? withKeyRecord(r.value, applied.keyBindings) : r.value;
      applyA11y(save);
      applyUiScale(save.displaySettings);
      setBindings(bindingsFromSave(save));
    })
    .catch(() => undefined);
}

/** Saved reduce-motion, high-contrast and key bindings take effect before the first screen; the OS is followed live while unset. */
function initAccessibility(): void {
  // A key change the last page did not finish writing is applied and written now.
  const mirrored = loadSave();
  const save = finishPendingBindings(mirrored, realStore);
  applyA11y(save);
  applyUiScale(save.displaySettings);
  decideKeysMovedNote(save.keyBindings);
  setBindings(bindingsFromSave(save));
  watchKeyLayout(window, safeLocalStorage());
  applyTouchLayout();
  catchUpWithStore(save, save !== mirrored);
  // Another tab's Display Size, Reduce motion or High contrast shows here without a reload.
  watchStoredKey(SAVE_KEY, () => {
    const theirs = loadSave();
    applyA11y(theirs);
    applyUiScale(theirs.displaySettings);
  });
  for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)']) {
    window.matchMedia(q).addEventListener('change', () => {
      applyPrefsToDocument(getPrefs());
    });
  }
  // A touch screen plugged in or folded away while on Auto changes the resolved size.
  window.matchMedia('(any-pointer: coarse)').addEventListener('change', () => {
    applyTouchLayout();
  });
}

/** Longest the browser may defer the sim prefetch before `requestIdleCallback` runs it anyway. */
export const SIM_PREFETCH_IDLE_TIMEOUT_MS = 4000;
/** Delay before the sim prefetch when `requestIdleCallback` is unavailable. */
export const SIM_PREFETCH_FALLBACK_MS = 1000;

/**
 * The deterministic sim lives in its own `sim` chunk (kept out of the menu entry; see docs/PERFORMANCE.md). Fetch it once the
 * menu is interactive and the browser is idle so starting a match does not wait on it. A failure is ignored: the real
 * import at match start reports it.
 */
function prefetchSimWhenIdle(): void {
  const go = (): void => {
    void import('@core/lazy-index').catch(() => undefined);
  };
  const run = (): void => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: SIM_PREFETCH_IDLE_TIMEOUT_MS });
    else setTimeout(go, SIM_PREFETCH_FALLBACK_MS);
  };
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
}

// `?hero=` / `?foe=` (dev and test builds only) go straight into the real Versus arena.
if ((flags.hero !== null || flags.foe !== null) && !window.location.hash) window.location.hash = '#arcade';

if (root) {
  mountNoticeBanner();
  watchLoadingViews();
  installTesterUi({ session: tester, store, now: () => Date.now() });
  initAccessibility();
  if (flags.gemBurstPreview) {
    void import('../fx/gem-burst-preview')
      .then((m) => { m.mountGemBurstPreview(root); })
      .catch((e: unknown) => { showCrashScreen(root, 'The preview could not start', e); });
  } else if (flags.play || flags.arenaDemo || flags.cinematicDemo || flags.boardDemo || flags.forceNoWebgl) {
    void enterPlay(root);
  } else {
    const menu = el('main');
    menu.id = 'menu';
    menu.dataset.simVersion = String(SIM_VERSION);
    root.replaceChildren(menu);
    const flow = new AppFlow({
      store,
      flags,
      now: () => Date.now(),
      replays: createReplayStore(() => Date.now()),
      navigate: navigateHash,
      replace: replaceHash,
    });
    startRouter(menu, {
      ...flow.screens(),
      // Arcade Versus (preview, FUN-DESIGN WP 11): a separate flow outside the story flow, in its own chunk loaded on first
      // use (see `lazyScreen`).
      arcade: lazyScreen(() => import('./arcade-versus'), 'Versus', (a, c) => { a.mountArcade(c); }, (a) => { a.unmountArcade(); }),
      // How to play (Help > Practice): lessons over a real fight with an idle foe, its own chunk.
      tutorial: lazyScreen(() => import('./tutorial'), 'Practice', (a, c) => { a.mountTutorial(c); }, (a) => { a.unmountTutorial(); }, () => `#${returnRoute('tutorial', 'help')}`),
      training: lazyScreen(() => import('./training'), 'Training', (a, c) => { a.mountTraining(c); }, (a) => { a.unmountTraining(); }, () => '#help'),
      online: flags.lobbyDemo ? lobbyDemoRoute() : onlineRoute(),
      // World Tour (preview, FUN-DESIGN 2.18): its own chunk like Arcade; same failed-load handling.
      tour: lazyScreen(() => import('./tour'), 'World Tour', (a, c) => { a.mountTour(c); }, (a) => { a.unmountTour(); }),
    });
  }
  if (!(flags.gemBurstPreview || flags.play || flags.arenaDemo || flags.cinematicDemo || flags.boardDemo || flags.forceNoWebgl)) prefetchSimWhenIdle();
  primeSfx();
  installUiSfx(document, playMenuSfx);
  installTestHook(SIM_VERSION, async (json) => {
    const r = await store.importJson(json);
    if (r.ok) window.dispatchEvent(new HashChangeEvent('hashchange'));
    return r.ok;
  });
}
