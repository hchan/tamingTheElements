// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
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
