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
 * DOM chrome around the Phaser canvas: fullscreen toggle (button and F key, both user gestures) Everything is removed when the game is destroyed.
 */
export function installPresentation(game: Phaser.Game, host: HTMLElement): void {
  const cleanups: (() => void)[] = [];
  // Not `counted`: this lives with the game (removed on destroy), not with a scene, so scene-teardown leak checks ignore it.
  const win = window;

  if (game.scale.fullscreen.available) {
    // The whole page, not Phaser's default wrapper around the canvas alone: the layers over a fight are DOM
    // (pause dialog, this button, keys hint, join-in box, help cards) and would not be shown at all.
    const page = document.documentElement;
    game.scale.fullscreenTarget = page;
    // Leaving the fight leaves fullscreen. Asked of the document: Phaser's ScaleManager is already destroyed here.
    cleanups.push(() => { leaveFullscreen(page); });
    const fs = button('fullscreenToggle', 'Toggle fullscreen', '⛶');
    const toggle = (): void => {
      game.scale.toggleFullscreen();
    };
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
