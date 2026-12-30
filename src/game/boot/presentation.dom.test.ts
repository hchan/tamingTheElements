// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, PAUSE_OVERLAY_ID } from '../a11y/pause-dialog';
import { installPresentation } from './presentation';

function fakeGame(available: boolean): { game: never; toggle: ReturnType<typeof vi.fn>; destroy: () => void } {
  const toggle = vi.fn();
  let onDestroy: (() => void) | undefined;
  const game = {
    events: { once: (_e: string, f: () => void) => { onDestroy = f; } },
    scale: { fullscreen: { available }, toggleFullscreen: toggle },
  };
  return { game: game as never, toggle, destroy: () => { onDestroy?.(); } };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('installPresentation', () => {
  it('adds a fullscreen button and F key when fullscreen is available, and removes them on destroy', () => {
    const g = fakeGame(true);
    installPresentation(g.game, document.body);
    document.getElementById('fullscreenToggle')?.click();
    expect(g.toggle).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    expect(g.toggle).toHaveBeenCalledTimes(2);
    g.destroy();
    expect(document.getElementById('fullscreenToggle')).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    expect(g.toggle).toHaveBeenCalledTimes(2);
  });
  it('keeps the pause dialog and every other layer over the fight on screen in fullscreen', () => {
    const host = document.createElement('div');
    const canvas = document.createElement('canvas');
    const card = document.createElement('div');
    host.append(canvas, card);
    document.body.append(host);
    let shown: Element | undefined;
    const scale = {
      fullscreen: { available: true },
      fullscreenTarget: null as HTMLElement | null,
      // As Phaser's getFullscreenTarget: with no target set, the canvas alone is moved into a new wrapper.
      toggleFullscreen: (): void => {
        let target: HTMLElement | null = scale.fullscreenTarget;
        if (!target) {
          target = document.createElement('div');
          canvas.before(target);
          target.append(canvas);
        }
        shown = target;
      },
    };
    installPresentation({ events: { once: () => undefined }, scale } as never, host);
    const pause = createPauseDialog({ onResume: () => undefined });
    pause.open();
    const toggle = document.getElementById('fullscreenToggle');
    toggle?.click();
    for (const layer of [canvas, card, toggle, document.getElementById(PAUSE_OVERLAY_ID)]) {
      expect(layer).not.toBeNull();
      expect(shown?.contains(layer)).toBe(true);
    }
    pause.destroy();
  });
  it('leaves fullscreen when the fight is torn down, and does nothing to a windowed page', () => {
    const exit = vi.fn(() => Promise.resolve());
    let element: Element | null = null;
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => element });
    try {
      const windowed = fakeGame(true);
      installPresentation(windowed.game, document.body);
      windowed.destroy();
      expect(exit).not.toHaveBeenCalled();
      const full = fakeGame(true);
      installPresentation(full.game, document.body);
      element = document.documentElement;
      full.destroy();
      expect(exit).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, 'exitFullscreen');
      Reflect.deleteProperty(document, 'fullscreenElement');
    }
  });
  it('stays in fullscreen when Restart builds the next fight before the old game is gone', () => {
    const exit = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => document.documentElement });
    try {
      const old = fakeGame(true);
      installPresentation(old.game, document.body);
      // Phaser destroys on its next frame, by which time Restart has already created the new game.
      const next = fakeGame(true);
      installPresentation(next.game, document.body);
      old.destroy();
      expect(exit).not.toHaveBeenCalled();
      next.destroy();
      expect(exit).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, 'exitFullscreen');
      Reflect.deleteProperty(document, 'fullscreenElement');
    }
  });
  it('stays in fullscreen when the old game goes while the next fight is still loading', () => {
    const exit = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => document.documentElement });
    try {
      const [oldPage, nextPage] = [document.createElement('div'), document.createElement('div')];
      oldPage.id = nextPage.id = 'battle';
      document.body.append(oldPage);
      const old = fakeGame(true);
      installPresentation(old.game, oldPage);
      document.body.append(nextPage);
      old.destroy();
      expect(exit).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, 'exitFullscreen');
      Reflect.deleteProperty(document, 'fullscreenElement');
    }
  });
  it('leaves fullscreen on Safari before 16.4, which only has the webkit names', () => {
    const exit = vi.fn();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => undefined });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: undefined });
    Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => document.documentElement });
    Object.defineProperty(document, 'webkitExitFullscreen', { configurable: true, value: exit });
    try {
      const full = fakeGame(true);
      installPresentation(full.game, document.body);
      full.destroy();
      expect(exit).toHaveBeenCalledTimes(1);
    } finally {
      for (const name of ['fullscreenElement', 'exitFullscreen', 'webkitFullscreenElement', 'webkitExitFullscreen']) Reflect.deleteProperty(document, name);
    }
  });
  it('does not take the keyboard when clicked, so Space and Enter stay attacks', () => {
    installPresentation(fakeGame(true).game, document.body);
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    document.getElementById('fullscreenToggle')?.dispatchEvent(press);
    // A cancelled mousedown leaves focus where it was; a focused button would be pressed again by Space or Enter.
    expect(press.defaultPrevented).toBe(true);
  });
  it('adds nothing without fullscreen support, and no rotate overlay ever', () => {
    installPresentation(fakeGame(false).game, document.body);
    expect(document.getElementById('fullscreenToggle')).toBeNull();
    expect(document.getElementById('rotateOverlay')).toBeNull();
  });
  it('ignores the F key typed in an input, textarea, select or contenteditable element', () => {
    const g = fakeGame(true);
    installPresentation(g.game, document.body);
    const ce = document.createElement('div');
    ce.setAttribute('contenteditable', 'true');
    for (const el of [document.createElement('input'), document.createElement('textarea'), document.createElement('select'), ce]) {
      document.body.append(el);
      el.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    }
    expect(g.toggle).not.toHaveBeenCalled();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    expect(g.toggle).toHaveBeenCalledTimes(1);
  });
});

describe('a refused fullscreen request', () => {
  /** As Phaser's startFullscreen: the request's answer is dropped. */
  function refusing(answer: () => unknown): void {
    const page = document.documentElement;
    Object.defineProperty(page, 'requestFullscreen', { configurable: true, writable: true, value: answer });
    const scale = {
      fullscreen: { available: true, request: 'requestFullscreen' },
      toggleFullscreen: (): void => { void page.requestFullscreen(); },
    };
    installPresentation({ events: { once: () => undefined }, scale } as never, document.body);
  }
  afterEach(() => { Reflect.deleteProperty(document.documentElement, 'requestFullscreen'); });

  it.each(['button', 'F key'])('is handled and said to the player (%s)', async (control) => {
    const answer = (): Promise<void> => Promise.reject(new TypeError('Permissions check failed'));
    refusing(answer);
    const press = (): void => {
      if (control === 'button') document.getElementById('fullscreenToggle')?.click();
      else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    };
    press();
    press();
    await vi.waitFor(() => { expect(document.getElementById('fullscreenNotice')?.textContent).toBe('Your browser did not allow full screen.'); });
    expect(document.querySelectorAll('#fullscreenNotice')).toHaveLength(1);
    expect(Object.getOwnPropertyDescriptor(document.documentElement, 'requestFullscreen')?.value).toBe(answer);
  });

  it('says so when the request throws', () => {
    refusing(() => { throw new TypeError('not allowed'); });
    document.getElementById('fullscreenToggle')?.click();
    expect(document.getElementById('fullscreenNotice')?.textContent).toBe('Your browser did not allow full screen.');
  });

  it('says so on the older prefixed browsers, which answer with an event', () => {
    refusing(() => undefined);
    document.getElementById('fullscreenToggle')?.click();
    expect(document.getElementById('fullscreenNotice')).toBeNull();
    document.dispatchEvent(new Event('webkitfullscreenerror'));
    expect(document.getElementById('fullscreenNotice')).not.toBeNull();
  });
});
