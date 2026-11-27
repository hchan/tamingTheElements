// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIGHT_SETTLED_EVENT, FIRST_RUN_REMOVE_MS, firstRunHint, firstRunPickArgs, firstRunLines, firstRunSeen } from './first-run-hint';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { memory } from './first-run-hint-kit';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('firstRunHint, PHONE-2 settle and removal', () => {
  const transitionEnd = (target: EventTarget, propertyName: string): void => {
    const e = new Event('transitionend', { bubbles: true });
    Object.defineProperty(e, 'propertyName', { value: propertyName });
    target.dispatchEvent(e);
  };

  it('pins the event name and the removal delay', () => {
    expect(FIGHT_SETTLED_EVENT).toBe('tte:fight-settled');
    expect(FIRST_RUN_REMOVE_MS).toBeGreaterThan(1500);
    expect(FIRST_RUN_REMOVE_MS).not.toBe(2500);
  });

  it('fades and counts as seen when the fight settles', () => {
    const store = memory();
    const card = firstRunHint(store, 60000) as HTMLElement;
    document.body.append(card);
    window.dispatchEvent(new Event(FIGHT_SETTLED_EVENT));
    expect(card.classList.contains('firstRunFade')).toBe(true);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('ignores the settle under the rotate overlay, and the timer still fades it later', () => {
    vi.useFakeTimers();
    const overlay = document.createElement('div');
    overlay.id = 'rotateOverlay';
    document.body.append(overlay);
    const card = firstRunHint(memory(), 100) as HTMLElement;
    document.body.append(card);
    window.dispatchEvent(new Event(FIGHT_SETTLED_EVENT));
    expect(card.classList.contains('firstRunFade')).toBe(false);
    overlay.hidden = true;
    vi.advanceTimersByTime(1000);
    expect(card.classList.contains('firstRunFade')).toBe(true);
  });

  it('leaves the DOM 1600 ms after the fade, not before', () => {
    vi.useFakeTimers();
    const card = firstRunHint(memory(), 1000) as HTMLElement;
    document.body.append(card);
    vi.advanceTimersByTime(1000);
    expect(card.classList.contains('firstRunFade')).toBe(true);
    vi.advanceTimersByTime(FIRST_RUN_REMOVE_MS - 1);
    expect(card.isConnected).toBe(true);
    vi.advanceTimersByTime(1);
    expect(card.isConnected).toBe(false);
  });

  it('is removed by the opacity transitionend, but not by a child target or another property', () => {
    const card = firstRunHint(memory(), 60000) as HTMLElement;
    document.body.append(card);
    window.dispatchEvent(new Event(FIGHT_SETTLED_EVENT));
    const child = card.querySelector('button') as HTMLElement;
    transitionEnd(child, 'opacity');
    transitionEnd(card, 'transform');
    expect(card.isConnected).toBe(true);
    transitionEnd(card, 'opacity');
    expect(card.isConnected).toBe(false);
  });

  it('Got it removes the settle listener', () => {
    const store = memory();
    const card = firstRunHint(store, 60000) as HTMLElement;
    document.body.append(card);
    card.querySelector('button')?.click();
    expect(() => window.dispatchEvent(new Event(FIGHT_SETTLED_EVENT))).not.toThrow();
    expect(card.classList.contains('firstRunFade')).toBe(false);
  });
});
describe('firstRunHint in portrait play', () => {
  const stub = (coarse: boolean, portrait: boolean): void => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse') && !q.includes('orientation') ? coarse : coarse && portrait }));
  };
  afterEach(() => vi.unstubAllGlobals());

  it('is one phone line with no footer and no 11 px font', () => {
    stub(true, true);
    const card = firstRunHint(memory(), 2500, (go) => { go(); }, true) as HTMLElement;
    const one = card.querySelectorAll('p.firstRunOne');
    expect(one).toHaveLength(1);
    expect(one[0]?.textContent).toMatch(/snag/i);
    expect(card.querySelectorAll('p')).toHaveLength(1);
    expect(card.querySelector('.firstRunMore')).toBeNull();
    expect(card.style.fontSize).toBe('');
  });

  it('leaves out Snag without it', () => {
    stub(true, true);
    const card = firstRunHint(memory(), 2500, (go) => { go(); }, false) as HTMLElement;
    expect(card.querySelector('p.firstRunOne')?.textContent).not.toMatch(/snag/i);
  });

  it('is unchanged when not portrait play', () => {
    stub(true, false);
    vi.stubGlobal('innerHeight', 900);
    const card = firstRunHint(memory(), 2500, (go) => { go(); }, true) as HTMLElement;
    expect(card.querySelector('p.firstRunOne')).toBeNull();
    expect(card.querySelector('.firstRunMore')).not.toBeNull();
  });
});

describe('first-run card font (qa-r119 N1)', () => {
  it('sets no inline font size on a 720p window (the CSS owns it, at least 16px)', () => {
    Object.defineProperty(window, 'innerHeight', { value: 720, configurable: true });
    const card = firstRunHint(memory());
    expect(card?.style.fontSize).toBe('');
  });
});

describe('firstRunPickArgs', () => {
  it("passes the controlled hero's action-bar names so the card never says Attack / Second attack", () => {
    const a = firstRunPickArgs('lavax');
    expect(a.names).toBeDefined();
    const text = firstRunLines(DEFAULT_BINDINGS, false, false, undefined, false, a.names).join(' ');
    expect(text).not.toContain('Second attack');
    expect(text).toContain(`${a.names?.[1] ?? ''} with`);
  });
  it('falls back to no names for an unknown hero', () => {
    expect(firstRunPickArgs('nobody').names).toBeUndefined();
  });
});
