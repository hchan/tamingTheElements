// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { controlsFor } from './online-quick-model';
import { createQuickView, QUICK_BACK_ID, QUICK_STATUS_ID } from './online-quick-view';

const noop = (): void => undefined;
const view = () => createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });
const escape = (on: HTMLElement, repeat = false): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: 'Escape', repeat, bubbles: true, cancelable: true });
  on.dispatchEvent(e);
  return e;
};

describe('createQuickView behaviour', () => {
  it('shows only the controls of the state and folds them in a live match', () => {
    const v = view();
    v.show('playing');
    const shown = Array.from(v.root.querySelectorAll<HTMLElement>(`button[id^="quick"], #quickPick, #quickLink, #${QUICK_BACK_ID}`)).filter((n) => !n.hidden && n.id !== 'quickMenu').map((n) => n.id);
    expect(shown.sort()).toEqual([...controlsFor('playing')].sort());
    expect(v.root.classList.contains('onlineLive')).toBe(true);
    expect(v.root.querySelector<HTMLElement>('#quickMenu')?.hidden).toBe(false);
    v.root.querySelector<HTMLButtonElement>('#quickMenu')?.click();
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    v.show('idle');
    expect(v.root.classList.contains('onlineLive')).toBe(false);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
  });

  it('the first idle draw puts the keys on the gold "Find an opponent"', () => {
    const v = view();
    document.body.append(v.root);
    v.show('idle');
    expect(document.activeElement).toBe(v.root.querySelector('#quickFind'));
    v.root.remove();
  });

  it('a double press on the menu does not start a search, a press after a moment does', () => {
    let now = 1000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const v = view();
    v.show('idle');
    const held = (): boolean => {
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      v.root.querySelector('#quickFind')?.dispatchEvent(e);
      return e.defaultPrevented;
    };
    now += 150;
    expect(held()).toBe(true);
    now += 600;
    expect(held()).toBe(false);
    clock.mockRestore();
  });

  it('the match menu icon toggles the panel and aria-expanded', () => {
    const v = view();
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    expect(menu?.getAttribute('aria-label')).toBe('Match menu');
    expect(menu?.hidden).toBe(true);
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
    v.show('playing');
    expect(menu?.hidden).toBe(false);
    menu?.click();
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    expect(menu?.getAttribute('aria-expanded')).toBe('true');
    menu?.click();
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
  });

  it('an open match panel is closed when the match ends (the live class is already gone, as after stopArena)', () => {
    const v = view();
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    v.show('playing');
    menu?.click();
    expect(menu?.getAttribute('aria-expanded')).toBe('true');
    v.root.classList.remove('onlineLive');
    v.show('ended');
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
    expect(menu?.hidden).toBe(true);
  });

  it('a message in a match shows by itself: it never opens or closes the match menu', () => {
    const v = view();
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    const status = v.root.querySelector<HTMLElement>(`#${QUICK_STATUS_ID}`);
    const open = (): [boolean, string | null | undefined] => [v.root.classList.contains('panelOpen'), menu?.getAttribute('aria-expanded')];
    v.show('playing');
    v.say('Waiting');
    expect(status?.hidden).toBe(false);
    expect(open()).toEqual([false, 'false']);
    menu?.click(); // the press does what it says, whatever message came a moment earlier
    expect(open()).toEqual([true, 'true']);
    v.unsay('Waiting');
    expect(status?.hidden).toBe(true);
    expect(open()).toEqual([true, 'true']);
    v.say('Waiting');
    menu?.click();
    expect(open()).toEqual([false, 'false']);
  });

  it('Escape closes the open match panel and hands the keys back to the fight; before a match it is left to Back', () => {
    const v = view();
    document.body.append(v.root);
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    expect(menu?.getAttribute('aria-controls')).toBe(v.root.id);
    v.show('matched');
    expect(escape(v.root).defaultPrevented).toBe(false);
    v.show('playing');
    menu?.click();
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    expect(escape(v.root).defaultPrevented).toBe(true);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
    // Space and Enter are attacks: a focused icon would open the panel again on the next one.
    expect(document.activeElement).toBe(document.body);
    v.show('ended');
    expect(escape(document.body).defaultPrevented).toBe(false);
    v.root.remove();
  });

  it('Escape in a live match opens the match menu instead of leaving: the router sees it as handled', () => {
    const v = view();
    document.body.append(v.root);
    v.show('playing');
    // The focus is on the arena or nowhere in a match, so the key arrives at the body, not inside the screen.
    expect(escape(document.body).defaultPrevented).toBe(true);
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    expect(document.activeElement).toBe(v.root.querySelector('#quickMenu'));
    // A held key does not flap the panel.
    expect(escape(document.body, true).defaultPrevented).toBe(true);
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    escape(document.body);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    v.root.remove();
  });

  it('a mouse press on the match menu icon leaves it unfocused, so Space and Enter (attacks) cannot open it again', () => {
    const v = view();
    document.body.append(v.root);
    v.show('playing');
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    const down = (): MouseEvent => {
      const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      menu?.dispatchEvent(e);
      return e;
    };
    expect(down().defaultPrevented).toBe(true);
    // Already focused (Escape opened the panel): a press on the icon lets go of it too.
    escape(document.body);
    expect(document.activeElement).toBe(menu);
    down();
    expect(document.activeElement).toBe(document.body);
    v.root.remove();
  });

  it('Escape in the chat dock or the pad prompt stays theirs, and a screen that was left takes no keys', () => {
    const v = view();
    const dock = document.createElement('div');
    dock.id = 'chatDock';
    const input = document.createElement('input');
    dock.append(input);
    document.body.append(v.root, dock);
    v.show('playing');
    expect(escape(input).defaultPrevented).toBe(false);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    dock.remove();
    // The gamepad's Leave prompt closes itself on Escape.
    const prompt = document.createElement('div');
    prompt.id = 'onlineLeavePrompt';
    document.body.append(prompt);
    expect(escape(document.body).defaultPrevented).toBe(false);
    prompt.remove();
    v.root.remove();
    expect(escape(document.body).defaultPrevented).toBe(false);
  });

  it('fail, report, pick and lockPick', () => {
    const v = view();
    v.fail('bad');
    expect(v.root.querySelector<HTMLElement>('#quickFailure')?.hidden).toBe(false);
    expect(v.root.querySelector<HTMLElement>(`#${QUICK_STATUS_ID}`)?.hidden).toBe(true);
    v.reportButton(true);
    expect(v.root.querySelector<HTMLElement>('#quickReport')?.hidden).toBe(false);
    expect(v.pick().bench).toHaveLength(2);
    v.lockPick(true);
    expect(v.root.querySelector<HTMLSelectElement>('#quickRace1')?.disabled).toBe(true);
    expect(v.root.querySelector<HTMLButtonElement>('#quickReady')?.disabled).toBe(true);
  });
});
