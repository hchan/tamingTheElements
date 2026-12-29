// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectIdrefsResolve } from '../app/aria-idrefs-testkit';
import { createPauseDialog, pauseHint, PAUSE_GIVE_UP_ID, PAUSE_OVERLAY_ID, type PauseDialog } from './pause-dialog';

let dialog: PauseDialog | undefined;
afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  document.body.replaceChildren();
});

const key = (k: string, shiftKey = false): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: k, shiftKey, cancelable: true, bubbles: true });
  document.dispatchEvent(e);
  return e;
};
const active = (): string => document.activeElement?.id ?? '';
const open = (o: Partial<Parameters<typeof createPauseDialog>[0]> = {}): PauseDialog =>
  (dialog = createPauseDialog({ onResume: vi.fn(), ...o }));

describe('pause hint', () => {
  it('names the keys', () => {
    expect(pauseHint()).toContain('Escape');
  });
});

describe('createPauseDialog (DOM)', () => {
  it('mounts hidden with dialog semantics, shows and focuses Resume on open', () => {
    dialog = open();
    const box = document.querySelector('[role="dialog"]');
    expect(box?.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(PAUSE_OVERLAY_ID)?.hidden).toBe(true);
    dialog.open();
    expect(dialog.isOpen).toBe(true);
    expect(document.getElementById(PAUSE_OVERLAY_ID)?.hidden).toBe(false);
    expect(active()).toBe('pauseResume');
  });

  it('keeps the keyboard on its button when a click back into the window lands beside the buttons', () => {
    dialog = open();
    dialog.open();
    // Not prevented, the browser moves focus to <body> and Enter and Space no longer work the menu.
    const takesFocus = (selector: string): boolean => {
      const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      document.querySelector(selector)?.dispatchEvent(e);
      return !e.defaultPrevented;
    };
    for (const beside of ['#pauseOverlay', '.pauseDialog', '#pauseTitle', '#pauseHint']) expect(takesFocus(beside), beside).toBe(false);
    for (const control of ['#pauseResume', '#pauseExit']) expect(takesFocus(control), control).toBe(true);
  });

  it('returns focus to the opener on close', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    dialog = open();
    dialog.open();
    dialog.close();
    expect(document.activeElement).toBe(opener);
    expect(document.getElementById(PAUSE_OVERLAY_ID)?.hidden).toBe(true);
  });

  it('Escape resumes (and is prevented) only while open', () => {
    const onResume = vi.fn();
    dialog = open({ onResume });
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(onResume).not.toHaveBeenCalled();
    dialog.open();
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('a repeated Escape (held key) while open is prevented but does not resume', () => {
    const onResume = vi.fn();
    dialog = open({ onResume, onPause: vi.fn() });
    dialog.open();
    const rep = new KeyboardEvent('keydown', { key: 'Escape', repeat: true, cancelable: true, bubbles: true });
    document.dispatchEvent(rep);
    expect(rep.defaultPrevented).toBe(true);
    expect(onResume).not.toHaveBeenCalled();
    expect(document.getElementById(PAUSE_OVERLAY_ID)?.hidden).toBe(false);
    key('Escape');
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('traps Tab and Shift+Tab inside, wrapping Resume -> Exit -> Resume', () => {
    dialog = open();
    dialog.open();
    expect(key('Tab').defaultPrevented).toBe(true);
    expect(active()).toBe('pauseExit');
    key('Tab');
    expect(active()).toBe('pauseResume');
    key('Tab', true);
    expect(active()).toBe('pauseExit');
  });

  it('includes the tester button only when asked, in the Tab cycle, and it calls onTester', () => {
    const onTester = vi.fn();
    dialog = open({ onTester });
    dialog.open();
    key('Tab');
    expect(active()).toBe('pauseTester');
    document.getElementById('pauseTester')?.click();
    expect(onTester).toHaveBeenCalledTimes(1);
    key('Tab');
    expect(active()).toBe('pauseExit');
  });

  it('Tab with focus outside the dialog lands on the first item, Shift+Tab on the last', () => {
    dialog = open();
    dialog.open();
    (document.activeElement as HTMLElement).blur();
    key('Tab');
    expect(active()).toBe('pauseResume');
    (document.activeElement as HTMLElement).blur();
    key('Tab', true);
    expect(active()).toBe('pauseExit');
  });

  it('Resume click calls onResume; destroy removes the DOM and the key listener', () => {
    const onResume = vi.fn();
    dialog = open({ onResume });
    dialog.open();
    document.getElementById('pauseResume')?.click();
    expect(onResume).toHaveBeenCalledTimes(1);
    dialog.destroy();
    expect(document.getElementById(PAUSE_OVERLAY_ID)).toBeNull();
    key('Escape');
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(dialog.isOpen).toBe(false);
  });

  it('destroy while open returns focus to the opener', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    dialog = open();
    dialog.open();
    expect(active()).toBe('pauseResume');
    dialog.destroy();
    expect(document.activeElement).toBe(opener);
  });

  it('destroy while closed leaves focus alone', () => {
    const other = document.createElement('button');
    document.body.append(other);
    dialog = open();
    other.focus();
    dialog.destroy();
    expect(document.activeElement).toBe(other);
  });

  it('destroy while open leaves the keys with a screen that has already taken them', () => {
    dialog = open({ onPause: vi.fn(), onConcede: vi.fn() });
    dialog.open();
    // Give up or Quit to menu: the next screen is drawn and focused first, the game (and this dialog) goes a frame later.
    const next = document.createElement('button');
    document.body.append(next);
    next.focus();
    dialog.destroy();
    expect(document.activeElement).toBe(next);
  });

  it('destroy while open does not leave the keys on its own buttons', () => {
    dialog = open({ onPause: vi.fn(), onRestart: vi.fn() });
    dialog.open();
    document.getElementById('pauseRestart')?.focus();
    dialog.destroy();
    expect(document.activeElement).toBe(document.body);
  });

  it('destroy while open does not throw when the opener was removed', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    dialog = open();
    dialog.open();
    opener.remove();
    expect(() => dialog?.destroy()).not.toThrow();
  });

  it('mounts in a custom host', () => {
    const host = document.createElement('div');
    document.body.append(host);
    dialog = open({ host });
    expect(host.querySelector('#pauseOverlay')?.parentElement).toBe(host);
    expect(document.body.querySelectorAll('#pauseOverlay')).toHaveLength(1);
  });

  it('Escape asks for a pause when closed (not in a text field), and Restart and the Pause button are wired', () => {
    const onPause = vi.fn();
    const onRestart = vi.fn();
    dialog = open({ onPause, onRestart });
    key('Escape');
    expect(onPause).toHaveBeenCalledTimes(1);
    const input = document.createElement('input');
    document.body.append(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true }));
    expect(onPause).toHaveBeenCalledTimes(1);
    dialog.button?.click();
    expect(onPause).toHaveBeenCalledTimes(2);
    document.getElementById('pauseRestart')?.click();
    expect(onRestart).toHaveBeenCalledTimes(1);
    dialog.open();
    key('Escape');
    expect(onPause).toHaveBeenCalledTimes(2);
  });

  it('Give up shows only when offered, keeps Resume first and calls onConcede', () => {
    const onConcede = vi.fn();
    dialog = open({ onConcede });
    const btn = document.getElementById(PAUSE_GIVE_UP_ID);
    expect(btn?.textContent).toBe('Give up');
    dialog.open();
    expect(active()).toBe('pauseResume');
    btn?.click();
    expect(onConcede).not.toHaveBeenCalled();
    expect(btn?.textContent).toBe('Really give up?');
    btn?.click();
    expect(onConcede).toHaveBeenCalledTimes(1);
  });

  it('a double-click on Give up only asks; the next click gives up', () => {
    const onConcede = vi.fn();
    dialog = open({ onConcede });
    const btn = document.getElementById(PAUSE_GIVE_UP_ID);
    dialog.open();
    const click = (detail: number): void => { btn?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })); };
    click(1);
    click(2);
    expect(onConcede).not.toHaveBeenCalled();
    expect(btn?.textContent).toBe('Really give up?');
    click(1);
    expect(onConcede).toHaveBeenCalledTimes(1);
  });

  it('Give up disarms when the dialog closes and reopens', () => {
    const onConcede = vi.fn();
    dialog = open({ onConcede });
    const btn = document.getElementById(PAUSE_GIVE_UP_ID);
    dialog.open();
    btn?.click();
    dialog.close();
    dialog.open();
    expect(btn?.textContent).toBe('Give up');
    btn?.click();
    expect(onConcede).not.toHaveBeenCalled();
  });

  it('announces the Give up confirm step in a polite status region and clears it on disarm', () => {
    dialog = open({ onConcede: vi.fn() });
    const status = document.getElementById('pauseStatus');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toBe('');
    dialog.open();
    document.getElementById(PAUSE_GIVE_UP_ID)?.click();
    expect(status?.textContent).toBe('Press Give up again to confirm.');
    dialog.close();
    expect(status?.textContent).toBe('');
  });

  it('aria-labelledby and aria-describedby resolve to the title and the hint text', () => {
    dialog = open();
    const overlay = document.getElementById(PAUSE_OVERLAY_ID) as HTMLElement;
    expect(expectIdrefsResolve(overlay)).toEqual(['pauseTitle', 'pauseHint']);
    expect(overlay.querySelector('#pauseTitle')?.textContent).toBe('Paused');
    expect(overlay.querySelector('#pauseHint')?.textContent).toBe(pauseHint());
  });

  it('has no Give up button without onConcede (tour, tester, Online)', () => {
    dialog = open();
    expect(document.getElementById(PAUSE_GIVE_UP_ID)).toBeNull();
  });

  it('has no Restart or Pause button without the options (Online)', () => {
    dialog = open();
    expect(dialog.button).toBeNull();
    expect(document.getElementById('pauseRestart')).toBeNull();
    expect(document.getElementById('pauseExit')?.textContent).toBe('Quit to menu');
  });
});
