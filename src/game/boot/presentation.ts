import type Phaser from 'phaser';

function button(id: string, label: string, text: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.id = id;
  b.type = 'button';
  b.textContent = text;
  b.setAttribute('aria-label', label);
  return b;
}

/** True when the key event comes from a field the player types into (input, textarea, select, contenteditable). */
function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const ce = el.getAttribute('contenteditable');
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || ce === '' || ce === 'true';
}

/** Safari before 16.4 has only the webkit names (Phaser enters fullscreen with them). */
interface WebkitDocument { readonly webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void }

function leaveFullscreen(page: Element): void {
  if (document.fullscreenElement === page) void document.exitFullscreen().catch(() => undefined);
  const old = document as Document & WebkitDocument;
  if (old.webkitFullscreenElement === page && !document.fullscreenElement) old.webkitExitFullscreen?.();
}

/**
 * The newest game's mark. Phaser destroys the old game a frame late, so on Restart or a friend joining in the next fight
 * may already exist; if its chunks are still resolving, only its `#battle` page does (`nextFightWaiting`).
 */
let newest: symbol | undefined;

/** Another fight's page is up: the one holding `host` is being replaced, not left. */
function nextFightWaiting(host: HTMLElement): boolean {
  return [...document.querySelectorAll('#battle')].some((page) => !page.contains(host));
}

const REFUSED_TEXT = 'Your browser did not allow full screen.';
const NOTICE_MS = 4000;

/** Says that the press did nothing; one line, which goes away by itself. */
function sayRefused(host: HTMLElement, timer: { id?: number }): void {
  const note = host.querySelector('#fullscreenNotice') ?? document.createElement('div');
  note.id = 'fullscreenNotice';
  note.setAttribute('role', 'status');
  host.append(note);
  note.textContent = REFUSED_TEXT;
  window.clearTimeout(timer.id);
  timer.id = window.setTimeout(() => { note.remove(); }, NOTICE_MS);
}

/**
 * Runs Phaser's toggle and hears the browser's answer to the request, which Phaser drops (an unhandled rejection).
 * The older webkit request answers with an event, not a promise.
 */
function toggleHearingRefusal(game: Phaser.Game, page: HTMLElement, refused: () => void): void {
  const name = game.scale.fullscreen.request;
  const target = page as unknown as Record<string, ((...args: unknown[]) => unknown) | undefined>;
  const request = target[name];
  if (!request) {
    game.scale.toggleFullscreen();
    return;
  }
  const own = Object.getOwnPropertyDescriptor(page, name);
  Object.defineProperty(page, name, {
    configurable: true,
    value: (...args: unknown[]): unknown => {
      const answer = request.apply(page, args);
      if (answer instanceof Promise) answer.catch(refused);
      else document.addEventListener('webkitfullscreenerror', refused, { once: true });
      return answer;
    },
  });
  try {
    game.scale.toggleFullscreen();
  } catch {
    refused();
  } finally {
    if (own) Object.defineProperty(page, name, own);
    else Reflect.deleteProperty(page, name);
  }
}

/**
 * DOM chrome around the Phaser canvas: fullscreen toggle (button and F key, both user gestures) Everything is removed when the game is destroyed.
 */
export function installPresentation(game: Phaser.Game, host: HTMLElement): void {
  const cleanups: (() => void)[] = [];
  // Not `counted`: this lives with the game (removed on destroy), not with a scene, so scene-teardown leak checks ignore it.
  const win = window;
  const mine = Symbol();
  newest = mine;

  if (game.scale.fullscreen.available) {
    // The whole page, not Phaser's default wrapper around the canvas alone: the layers over a fight are DOM
    // (pause dialog, this button, keys hint, join-in box, help cards) and would not be shown at all.
    const page = document.documentElement;
    game.scale.fullscreenTarget = page;
    // Leaving the fight leaves fullscreen; a fight replaced by the next one does not. Asked of the document: Phaser's
    // ScaleManager is already destroyed here.
    cleanups.push(() => { if (newest === mine && !nextFightWaiting(host)) leaveFullscreen(page); });
    const fs = button('fullscreenToggle', 'Toggle fullscreen', '⛶');
    const notice: { id?: number } = {};
    const toggle = (): void => {
      toggleHearingRefusal(game, page, () => { if (fs.isConnected) sayRefused(host, notice); });
    };
    cleanups.push(() => { window.clearTimeout(notice.id); host.querySelector('#fullscreenNotice')?.remove(); });
    fs.addEventListener('click', toggle);
    // A click must not leave the button focused: Space and Enter are attacks, and would press it again and drop fullscreen.
    // Tab still reaches it, and then Space and Enter press it as for any button.
    fs.addEventListener('mousedown', (e) => { e.preventDefault(); });
    host.append(fs);
    cleanups.push(() => { fs.remove(); });
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || isTypingTarget(e.target)) return;
      toggle();
    };
    win.addEventListener('keydown', onKey);
    cleanups.push(() => { win.removeEventListener('keydown', onKey); });
  }

  game.events.once('destroy', () => {
    for (const off of cleanups.splice(0)) off();
  });
}
