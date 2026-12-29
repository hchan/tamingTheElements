// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMenuKeys } from '@ui/keyboard';
import { defaultScreens, startRouter } from '@ui/router';
import { tutorialOverlay } from '@ui/screens/tutorial-overlay';
import { createPauseDialog, PAUSE_GIVE_UP_ID } from '../a11y/pause-dialog';
import { BONUS_TARGETS } from './bonus-stage-model';
import { bonusStageView } from './bonus-stage-view';
import { rig, say } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

/**
 * A browser clicks the focused button or link on every Enter keydown, the repeats of a held key too, unless the keydown is
 * cancelled. These presses do the same: a new screen or step must not be pressed by the key that opened it.
 */
function enter(repeat: boolean, key = 'Enter'): boolean {
  const target = document.activeElement as HTMLElement;
  const go = target.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }));
  if (go && key === 'Enter') target.click();
  return go;
}

let off: (() => void) | undefined;
/** The menu keys as the router installs them, on a route where Escape does nothing. */
const menuKeys = (): void => { off = installMenuKeys(document, () => 'loading', vi.fn()); };

beforeEach(() => {
  resetRestMemory();
  window.location.hash = '';
});
afterEach(() => {
  off?.();
  off = undefined;
  document.body.replaceChildren();
});

describe('a held Enter presses one button only', () => {
  it('Back to the main menu does not press the menu entry that takes the focus', async () => {
    window.location.hash = '#help';
    const menu = document.createElement('main');
    document.body.append(menu);
    off = startRouter(menu, defaultScreens());
    const back = [...menu.querySelectorAll<HTMLAnchorElement>('a')].find((a) => a.getAttribute('href') === '#main');
    back?.focus();
    enter(false);
    await vi.waitFor(() => { expect(document.activeElement?.closest('.mainMenuList')).not.toBeNull(); });
    enter(true);
    await vi.dynamicImportSettled();
    expect(window.location.hash).toBe('#main');
  });

  it('Find an opponent does not press Cancel', () => {
    menuKeys();
    const r = rig();
    const n = r.mount();
    n.querySelector<HTMLElement>('#quickFind')?.focus();
    const later = performance.now() + 1000; // the screen ignores presses in its first half second
    const clock = vi.spyOn(performance, 'now').mockReturnValue(later);
    enter(false);
    clock.mockRestore();
    expect(document.activeElement?.id).toBe('quickCancel');
    const searching = say(n);
    enter(true);
    expect(document.activeElement?.id).toBe('quickCancel');
    expect(say(n)).toBe(searching);
    r.unmounts.forEach((u) => { u(); });
  });

  it('Give up is not confirmed by the key that armed it', () => {
    menuKeys();
    const onConcede = vi.fn();
    const dialog = createPauseDialog({ onResume: vi.fn(), onConcede });
    dialog.open();
    document.getElementById(PAUSE_GIVE_UP_ID)?.focus();
    enter(false);
    enter(true);
    expect(onConcede).not.toHaveBeenCalled();
    enter(false);
    expect(onConcede).toHaveBeenCalledTimes(1);
    dialog.destroy();
  });

  it('the Bonus Stage takes one press per target', () => {
    menuKeys();
    const { view, stop } = bonusStageView({ element: 'fire', schedule: () => () => undefined, onDone: vi.fn() });
    document.body.append(view);
    view.querySelector<HTMLButtonElement>('.bonusTarget')?.focus();
    enter(false);
    for (let i = 0; i < BONUS_TARGETS.fire.reduce((n, t) => n + t.count, 0); i++) enter(true);
    expect(view.querySelectorAll('.bonusTarget:disabled')).toHaveLength(1);
    stop();
  });

  it('an attack key still held when the lessons end does not leave the done card', () => {
    menuKeys();
    const onSkip = vi.fn();
    const overlay = tutorialOverlay({ onSkip, reducedMotion: true });
    document.body.append(overlay.root);
    overlay.showDone('Done.');
    enter(true);
    expect(onSkip).not.toHaveBeenCalled();
    enter(false);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('a repeat is left alone away from buttons and links', () => {
    menuKeys();
    const field = document.createElement('textarea');
    document.body.append(field);
    field.focus();
    expect(enter(true)).toBe(true);
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    expect(enter(true, 'ArrowDown')).toBe(true);
    expect(enter(true, ' ')).toBe(false);
  });
});
