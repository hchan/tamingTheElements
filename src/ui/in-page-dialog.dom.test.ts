// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askConfirm, showNotice } from './in-page-dialog';

afterEach(() => {
  window.dispatchEvent(new Event('hashchange'));
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const box = (): HTMLElement | null => document.querySelector('[role="alertdialog"]');
const byId = (id: string): HTMLButtonElement => {
  const b = document.querySelector<HTMLButtonElement>(`#${id}`);
  if (b === null) throw new Error(`no #${id}`);
  return b;
};
const key = (k: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e;
};
const opener = (): HTMLButtonElement => {
  const b = document.createElement('button');
  document.body.append(b);
  b.focus();
  return b;
};

describe('showNotice', () => {
  it('is a labelled modal alertdialog with one OK button, focused', () => {
    void showNotice('Team not ready', 'No hero has been selected yet!');
    const d = box();
    expect(d?.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(d?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Team not ready');
    expect(document.getElementById(d?.getAttribute('aria-describedby') ?? '')?.textContent).toBe('No hero has been selected yet!');
    expect([...(d?.querySelectorAll('button') ?? [])].map((b) => b.textContent)).toEqual(['OK']);
    expect(document.activeElement).toBe(byId('askSafe'));
  });

  it('OK closes it and returns focus to where it was', async () => {
    const from = opener();
    const done = showNotice('t', 'm');
    byId('askSafe').click();
    await done;
    expect(box()).toBeNull();
    expect(document.activeElement).toBe(from);
  });
});

describe('askConfirm', () => {
  it('focuses the safe choice, and only the action answers yes', async () => {
    const no = askConfirm('Overwrite your save?', 'm', 'Overwrite save');
    expect(document.activeElement).toBe(byId('askSafe'));
    expect(byId('askSafe').textContent).toBe('Cancel');
    expect(byId('askAction').textContent).toBe('Overwrite save');
    byId('askSafe').click();
    expect(await no).toBe(false);

    const yes = askConfirm('t', 'm', 'Go');
    byId('askAction').click();
    expect(await yes).toBe(true);
  });

  it('the second half of a double-click on the opening button does not answer yes', async () => {
    const answered = vi.fn();
    const answer = askConfirm('t', 'm', 'Go').then(answered);
    byId('askAction').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(box()).not.toBeNull();
    byId('askAction').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await answer;
    expect(answered).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('Escape cancels and the page behind never hears it; a held Escape does nothing', async () => {
    const behind = vi.fn();
    document.addEventListener('keydown', behind);
    const answer = askConfirm('t', 'm', 'Go');
    key('Escape', { repeat: true });
    expect(box()).not.toBeNull();
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(await answer).toBe(false);
    expect(box()).toBeNull();
    expect(behind).not.toHaveBeenCalled();
    document.removeEventListener('keydown', behind);
  });

  it('keeps Tab inside, both ways, also after focus was lost', () => {
    opener();
    void askConfirm('t', 'm', 'Go');
    key('Tab');
    expect(document.activeElement).toBe(byId('askAction'));
    key('Tab');
    expect(document.activeElement).toBe(byId('askSafe'));
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(byId('askAction'));
    byId('askAction').blur();
    key('Tab');
    expect(document.activeElement).toBe(byId('askSafe'));
  });

  it('a held Enter or Space from the button that opened it does not answer it', () => {
    void askConfirm('t', 'm', 'Go');
    for (const k of ['Enter', ' ']) expect(key(k, { repeat: true }).defaultPrevented).toBe(true);
    expect(key('Enter').defaultPrevented).toBe(false);
  });

  it('a click on the dimmed page cannot take focus away', () => {
    void askConfirm('t', 'm', 'Go');
    const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    document.querySelector('.askBackdrop')?.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it('leaving the screen or opening another one cancels the open dialog', async () => {
    const first = askConfirm('a', 'm', 'Go');
    const second = askConfirm('b', 'm', 'Go');
    expect(await first).toBe(false);
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
    window.dispatchEvent(new Event('hashchange'));
    expect(await second).toBe(false);
    expect(box()).toBeNull();
  });
});
