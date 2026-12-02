import type Phaser from 'phaser';

/** Game event emitted when a full-screen DOM overlay starts or stops blocking the arena (true = blocked). */
export const BLOCKED_EVENT = 'tte:blocked';

function button(id: string, label: string, text: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.id = id;
  b.type = 'button';
  b.textContent = text;
  b.setAttribute('aria-label', label);
  return b;
}

/** True when the key event comes from a field the player types into (input, textarea, select, contenteditable). */
export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const ce = el.getAttribute('contenteditable');
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || ce === '' || ce === 'true';
}

/**
 * DOM chrome around the Phaser canvas: fullscreen toggle (button and F key, both user gestures) Everything is removed when the game is destroyed.
 */
export function installPresentation(game: Phaser.Game, host: HTMLElement): void {
  const cleanups: (() => void)[] = [];
  // Not `counted`: this lives with the game (removed on destroy), not with a scene, so scene-teardown leak checks ignore it.
  const win = window;

  if (game.scale.fullscreen.available) {
    const fs = button('fullscreenToggle', 'Toggle fullscreen', '⛶');
    const toggle = (): void => {
      game.scale.toggleFullscreen();
    };
    fs.addEventListener('click', toggle);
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
