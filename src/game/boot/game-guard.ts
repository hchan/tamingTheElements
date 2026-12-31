/**
 * What the player gets when a running game cannot go on: an error inside a frame, a lost graphics context, or a loading
 * screen that never ends. Phaser-free (a fake game in tests); `createGame` installs it on every game.
 */
import { noteCover } from '../platform/input/screen-cover';
import { menuLink, reloadButton, showErrorScreen, showReloadScreen } from './error-screen';

/** The part of `Phaser.Game` the guard uses. */
export interface GuardedGame {
  step: (time: number, delta: number) => void;
  /** Set by `destroy` until the next frame runs the teardown (not in Phaser's typings, hence optional). */
  readonly pendingDestroy?: boolean;
  readonly canvas: HTMLCanvasElement | null;
  /** Phaser notes a lost context here from the moment the renderer exists. */
  readonly renderer?: object | null;
  readonly events: { once(event: string, fn: () => void): unknown; emit(event: string): unknown };
  readonly loop: { stop(): unknown };
  destroy(removeCanvas: boolean): void;
}

export interface GuardOptions {
  /** A shared online match: its sim cannot stop for one side only. */
  readonly online: boolean;
  /** A loading screen is up that leads on to a real screen; `loaded` ends it. */
  readonly loading: boolean;
}

export interface GameGuard {
  /** The loading screen is over. */
  loaded(): void;
  /** Closes a game that must not go on, with words and a way out (Reload, Back to menu). */
  end(title: string, message: string): void;
  /** Runs work outside the frame loop (the first scene start) with the same handling of errors. */
  run(work: () => void): void;
}

/** How long a loading screen may take before it shows its own way back (Escape works from the start). */
export const SLOW_LOAD_MS = 4000;
export const STOPPED_TITLE = 'The game stopped';
export const STOPPED_TEXT = 'Something went wrong. Go back to the menu and start again.';
export const GRAPHICS_TEXT = 'The graphics stopped. Wait a moment. If the picture does not come back, reload the page.';

/** Emitted on the game as the guard closes it: at once, where Phaser's own `destroy` waits for the next frame. */
export const STOPPED_EVENT = 'tte-stopped';

const dead = new WeakSet();

/** True for a game the guard already closed: Phaser never emits `destroy` for it again, so nothing may wait on that. */
export function isDeadGame(game: object): boolean {
  return dead.has(game);
}

/** A way back over the canvas, for a loading screen that is taking long. Escape does the same from the start. */
function loadingExit(host: HTMLElement): () => void {
  const link = menuLink();
  link.style.cssText = 'position:fixed;top:12px;left:12px;z-index:30';
  link.dataset['loadingBack'] = ''; // ui/pad-nav: B takes a pad-only player back while the pictures download
  const startHash = window.location.hash;
  const onKey = (e: KeyboardEvent): void => {
    // On window, so every screen's own Escape runs first; one that already left the screen changed the hash.
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || window.location.hash !== startHash) return;
    e.preventDefault();
    window.location.hash = '#main';
  };
  window.addEventListener('keydown', onKey);
  const timer = setTimeout(() => { host.append(link); }, SLOW_LOAD_MS);
  return () => {
    window.removeEventListener('keydown', onKey);
    clearTimeout(timer);
    link.remove();
  };
}

/** Covers the black canvas while the context is lost. Nothing is focused: a held fight key must not press Reload. */
function graphicsNotice(): HTMLElement {
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.dataset['padCover'] = ''; // ui/pad-nav: the pad works this notice, not the fight or a dialog under it
  box.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;text-align:center;background:#000d;color:#fff';
  const p = document.createElement('p');
  p.textContent = GRAPHICS_TEXT;
  box.append(p, reloadButton(), menuLink());
  return box;
}

/**
 * While the notice covers the screen no key reaches what is under it (the fight, or a pause dialog nobody can see, which
 * would hold Tab inside itself). Tab walks the notice's own two controls; browser shortcuts are left alone.
 */
function noticeKeys(box: HTMLElement): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopPropagation();
    const own = [...box.querySelectorAll<HTMLElement>('button, a')];
    const at = own.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Tab') {
      e.preventDefault();
      own[(at + 1) % own.length]?.focus();
    } else if (at < 0 && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault(); // a button under the cover may still have the focus
    }
  };
  window.addEventListener('keydown', onKey, true);
  return () => { window.removeEventListener('keydown', onKey, true); };
}

export function guardGame(game: GuardedGame, host: HTMLElement, opts: GuardOptions): GameGuard {
  const frame = game.step.bind(game);
  let broken = false;
  let gone = false;
  let notice: HTMLElement | undefined;
  let freeKeys: (() => void) | undefined;
  let endLoading = opts.loading ? loadingExit(host) : undefined;

  const loaded = (): void => {
    endLoading?.();
    endLoading = undefined;
  };
  const dropNotice = (): void => {
    freeKeys?.();
    notice?.remove();
    notice = undefined;
  };
  const clear = (): void => {
    loaded();
    dropNotice();
  };

  const fail = (e: unknown): void => {
    console.error('the game stopped', e);
    if (game.pendingDestroy) {
      // Teardown itself threw: end the loop and release whoever waits on `destroy`.
      dead.add(game);
      game.loop.stop();
      clear();
      game.events.emit('destroy');
      return;
    }
    close((root) => { showErrorScreen(root, STOPPED_TITLE, STOPPED_TEXT); });
  };

  const close = (say: (root: HTMLElement) => void): void => {
    if (broken) return;
    broken = true;
    dead.add(game);
    clear();
    say(host.parentElement ?? host);
    // Frees the sound, keys and pause dialog on the next frame.
    game.destroy(true);
    game.events.emit(STOPPED_EVENT);
  };
  const end = (title: string, message: string): void => {
    close((root) => { showReloadScreen(root, title, message); });
  };

  const run = (work: () => void): void => {
    try {
      work();
    } catch (e) {
      fail(e);
    }
  };

  // Phaser asks for the next frame only after `step` returns: an error would freeze the picture for good, with nothing said.
  game.step = (time, delta) => {
    // While the context is lost nothing is drawn, so a local fight waits instead of running unseen.
    if (notice && !opts.online && !game.pendingDestroy) return;
    run(() => { frame(time, delta); });
  };

  const onLost = (): void => {
    if (gone || broken || notice || game.pendingDestroy) return;
    notice = graphicsNotice();
    noteCover();
    host.append(notice);
    freeKeys = noticeKeys(notice);
  };
  // Phaser added its own listeners first (they rebuild the textures), so these run after them.
  game.events.once('ready', () => {
    game.canvas?.addEventListener('webglcontextlost', onLost);
    game.canvas?.addEventListener('webglcontextrestored', dropNotice);
    if ((game.renderer as { readonly contextLost?: boolean } | null | undefined)?.contextLost === true) onLost(); // lost before we were listening
  });
  game.events.once('destroy', () => {
    gone = true;
    clear();
  });

  return { loaded, end, run };
}
