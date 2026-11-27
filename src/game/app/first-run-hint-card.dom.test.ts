// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIRST_RUN_KEY, ROUND_OVER_EVENT, SUPER_CUT_EVENT, TAG_CALL_EVENT, anySnag, firstRunHint, firstRunLines, firstRunSeen, firstRunPhoneLine, firstRunShortLine, markFirstRunSeen } from './first-run-hint';
import { labelsFromBindings } from '../hud/action-bar';
import { DEFAULT_BINDINGS, actionKeyLabel } from '../platform/input/bindings';
import { memory } from './first-run-hint-kit';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('markFirstRunSeen', () => {
  it('makes firstRunSeen true', () => {
    const store = memory();
    expect(firstRunSeen(store)).toBe(false);
    markFirstRunSeen(store);
    expect(firstRunSeen(store)).toBe(true);
  });
});

describe('firstRunHint', () => {
  it('shows on a fresh store, in words, and Got it removes it and remembers', () => {
    const store = memory();
    const card = firstRunHint(store);
    expect(card).not.toBeNull();
    document.body.append(card as HTMLElement);
    expect(card?.textContent).toContain('First blood');
    expect(card?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
    card?.querySelector('button')?.click();
    expect(document.getElementById('firstRunHint')).toBeNull();
    expect(store.data.get(FIRST_RUN_KEY)).toBe('1');
    expect(firstRunSeen(store)).toBe(true);
    expect(firstRunHint(store)).toBeNull();
  });

  it('stays hidden and does not start its fade timer until the arena is ready', () => {
    vi.useFakeTimers();
    const store = memory();
    let ready = (): void => undefined;
    const card = firstRunHint(store, 1000, (go) => { ready = go; });
    vi.advanceTimersByTime(5000);
    expect(card?.classList.contains('firstRunWait')).toBe(true);
    expect(firstRunSeen(store)).toBe(false);
    ready();
    expect(card?.classList.contains('firstRunWait')).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('fades and counts as seen after the timer', () => {
    vi.useFakeTimers();
    const store = memory();
    const card = firstRunHint(store, 1000);
    vi.advanceTimersByTime(1000);
    expect(card?.classList.contains('firstRunFade')).toBe(true);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('fades at once when the round ends, and a lone hero gets no Tag line', () => {
    const store = memory();
    const card = firstRunHint(store, 60000, (go) => { go(); }, true, undefined, false);
    document.body.append(card as HTMLElement);
    expect(card?.textContent).not.toMatch(/Tag/);
    window.dispatchEvent(new Event(ROUND_OVER_EVENT));
    expect(card?.classList.contains('firstRunFade')).toBe(true);
    expect(firstRunSeen(store)).toBe(true);
    expect(firstRunLines(DEFAULT_BINDINGS, false, true, undefined, true).join(' ')).toContain('Tag with 3');
    expect(firstRunLines(DEFAULT_BINDINGS, true, true, undefined, false).join(' ')).not.toMatch(/Tag/);
  });

  it('leaves at once when a super cut-in starts', () => {
    const store = memory();
    const card = firstRunHint(store, 60000);
    document.body.append(card as HTMLElement);
    window.dispatchEvent(new Event(SUPER_CUT_EVENT));
    expect(card?.classList.contains('firstRunFade')).toBe(true);
    expect(card?.isConnected).toBe(false);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('a card already fading from a tap still leaves at once when the super cut-in or tag call starts (QA r91)', () => {
    for (const ev of [SUPER_CUT_EVENT, TAG_CALL_EVENT]) {
      const card = firstRunHint(memory(), 60000);
      document.body.append(card as HTMLElement);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }));
      expect(card?.classList.contains('firstRunFade')).toBe(true);
      expect(card?.isConnected).toBe(true);
      window.dispatchEvent(new Event(ev));
      expect(card?.isConnected).toBe(false);
    }
  });

  it('leaves at once when a tag call starts (QA r41), and on the first Strike tap', () => {
    const store = memory();
    const card = firstRunHint(store, 60000);
    document.body.append(card as HTMLElement);
    window.dispatchEvent(new Event(TAG_CALL_EVENT));
    expect(card?.classList.contains('firstRunFade')).toBe(true);
    expect(card?.isConnected).toBe(false);
    const store2 = memory();
    const card2 = firstRunHint(store2, 60000);
    const strike = document.createElement('button');
    document.body.append(card2 as HTMLElement, strike);
    strike.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(card2?.classList.contains('firstRunFade')).toBe(true);
  });

  it('fades at the first key or tap outside the card, but not on Tab', () => {
    const store = memory();
    const card = firstRunHint(store);
    document.body.append(card as HTMLElement);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(card?.classList.contains('firstRunFade')).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(card?.classList.contains('firstRunFade')).toBe(true);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('survives a throwing store: reads as unseen and never throws', () => {
    const bad = {
      getItem: (): string | null => {
        throw new Error('no');
      },
      setItem: (): void => {
        throw new Error('no');
      },
    };
    expect(firstRunSeen(bad)).toBe(false);
    expect(() => firstRunHint(bad)?.querySelector('button')?.click()).not.toThrow();
  });

  it('has a one-line short form that keeps the key names and drops Snag or Tag when absent (QA r31)', () => {
    const line = firstRunShortLine(DEFAULT_BINDINGS);
    expect(line).toMatch(/Attack 1.*Dash 7.*Guard 8.*Super 9.*Tag 3/);
    expect(line).toMatch(/Snag C/);
    expect(firstRunShortLine(DEFAULT_BINDINGS, false, false)).not.toMatch(/Snag|Tag/);
  });

  it('names the live keys', () => {
    expect(firstRunLines({ ...DEFAULT_BINDINGS, dash: ['KeyV'] }).join(' ')).toContain('Dash with V');
  });

  it('names every key exactly as the action bar labels it (Dash 7, Guard 8, Super 9, Tag 3, Cleanse =)', () => {
    const text = firstRunLines(DEFAULT_BINDINGS).join(' ');
    expect(text).toContain('Attack with 1 or Space.');
    expect(text).toContain('Second attack with 2 or Enter.');
    const named = firstRunLines(DEFAULT_BINDINGS, false, true, undefined, true, ['Blast', 'Flame']).join(' ');
    expect(named).toContain('Blast with 1 or Space. Flame with 2 or Enter.');
    expect(named).not.toMatch(/Strike|Special/);
    expect(text).toContain('Snag with C');
    expect(text).toContain('Dash with 7;');
    expect(text).toContain('hold 8 to Guard');
    expect(text).toContain('press 9.');
    expect(text).toContain('Tag with 3 ');
    expect(text).toContain('press = to Cleanse');
    for (const a of ['slot1', 'dash', 'guard', 'super', 'slot3', 'cleanse'] as const) expect(actionKeyLabel(DEFAULT_BINDINGS, a)).toBeDefined();
    expect(Object.values(labelsFromBindings(DEFAULT_BINDINGS))).toEqual(expect.arrayContaining(['7', '8', '9', '=']));
  });

  it('describes the touch controls on a touch device and the live keys otherwise', () => {
    const touch = firstRunLines(DEFAULT_BINDINGS, true).join(' ');
    expect(touch).toMatch(/stick/i);
    expect(touch).not.toMatch(/WASD|arrows|press /i);
    const keys = firstRunLines(DEFAULT_BINDINGS).join(' ');
    expect(keys).toContain('Up/W');
    expect(keys).not.toMatch(/stick|tap/i);
    expect(keys + touch).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('the landscape phone line names the bar and keeps Snag only when present (the e2e "Tap the bar" check)', () => {
    expect(firstRunPhoneLine()).toMatch(/Tap the bar/);
    expect(firstRunPhoneLine()).toContain('Snag');
    expect(firstRunPhoneLine(false)).not.toContain('Snag');
  });

  it('names Snag only for a side that has it (Treenoc, Wispera, Curomo, Echo)', () => {
    expect(anySnag(['sindarosa', 'pax'])).toBe(false);
    expect(anySnag(['sindarosa', 'treenoc'])).toBe(true);
    expect(firstRunLines(DEFAULT_BINDINGS, false, false).join(' ')).not.toMatch(/snag/i);
    expect(firstRunLines(DEFAULT_BINDINGS, true, false).join(' ')).not.toMatch(/snag/i);
    expect(firstRunLines(DEFAULT_BINDINGS, true, true).join(' ')).toMatch(/snag/i);
  });

  it('names the key of the own Snag box as Snag, so the card and the bar agree (Echo: 1 is Snag)', () => {
    const echo = firstRunLines(DEFAULT_BINDINGS, false, true, 0).join(' ');
    expect(echo).toContain('Snag with C or 1');
    expect(echo).not.toContain('Attack with 1');
    expect(echo).toContain('Attack with 2 or Enter');
    const curomo = firstRunLines(DEFAULT_BINDINGS, false, true, 1).join(' ');
    expect(curomo).toContain('Snag with C or 2');
    expect(curomo).toContain('Attack with 1 or Space');
    expect(firstRunLines(DEFAULT_BINDINGS, true, true).join(' ')).toMatch(/Snag box/);
  });

  it('stays unfaded while the rotate overlay is up', () => {
    vi.useFakeTimers();
    const overlay = document.createElement('div');
    overlay.id = 'rotateOverlay';
    document.body.append(overlay);
    const card = firstRunHint(memory(), 100) as HTMLElement;
    document.body.append(card);
    vi.advanceTimersByTime(1000);
    expect(card.classList.contains('firstRunFade')).toBe(false);
    overlay.hidden = true;
    vi.advanceTimersByTime(1000);
    expect(card.classList.contains('firstRunFade')).toBe(true);
    overlay.remove();
    card.remove();
    vi.useRealTimers();
  });
});

