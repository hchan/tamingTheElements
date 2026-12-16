// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { controlsFor } from './online-quick-model';
import { createQuickView, QUICK_BACK_ID, QUICK_STATUS_ID } from './online-quick-view';

const noop = (): void => undefined;
const view = () => createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });

describe('createQuickView behaviour', () => {
  it('shows only the controls of the state and folds them in a live match', () => {
    const v = view();
    v.show('playing');
    const shown = Array.from(v.root.querySelectorAll<HTMLElement>(`button[id^="quick"], #quickPick, #quickLink, #${QUICK_BACK_ID}`)).filter((n) => !n.hidden && n.id !== 'quickMenu').map((n) => n.id);
    expect(shown.sort()).toEqual([...controlsFor('playing')].sort());
    expect(v.root.classList.contains('onlineLive')).toBe(true);
    expect(v.root.querySelector<HTMLElement>('#quickMenu')?.hidden).toBe(false);
    v.say('hi');
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    v.show('idle');
    expect(v.root.classList.contains('onlineLive')).toBe(false);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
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

  it('Escape closes the open match panel and refocuses the icon; closed, it is left alone', () => {
    const v = view();
    document.body.append(v.root);
    const menu = v.root.querySelector<HTMLButtonElement>('#quickMenu');
    expect(menu?.getAttribute('aria-controls')).toBe(v.root.id);
    v.show('playing');
    const press = (): KeyboardEvent => {
      const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      v.root.querySelector<HTMLElement>('#quickLeave')?.dispatchEvent(e);
      return e;
    };
    expect(press().defaultPrevented).toBe(false);
    menu?.click();
    expect(v.root.classList.contains('panelOpen')).toBe(true);
    expect(press().defaultPrevented).toBe(true);
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu);
    v.root.remove();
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
