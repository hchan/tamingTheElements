// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIRST_RUN_HINT_ID, FIRST_RUN_KEY, ROUND_OVER_EVENT, SUPER_CUT_EVENT, TAG_CALL_EVENT, anySnag, firstRunHint, firstRunLines, firstRunSeen, firstRunShortLine, markFirstRunSeen } from './first-run-hint';
import { METER_BARS } from '@core/index';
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
    expect(document.getElementById(FIRST_RUN_HINT_ID)).toBeNull();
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
    expect(firstRunLines(DEFAULT_BINDINGS, true, undefined, true).join(' ')).toContain('Tag with 9');
    expect(firstRunLines(DEFAULT_BINDINGS, true, undefined, false).join(' ')).not.toMatch(/Tag/);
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
    expect(line).toMatch(/Attack 1.*Dash 7.*Guard 6.*Super 5.*Tag 9/);
    expect(line).toMatch(/Snag C/);
    expect(firstRunShortLine(DEFAULT_BINDINGS, false, false)).not.toMatch(/Snag|Tag/);
  });

  it('names a hero\'s own Snag box once in the one-line form, with both keys (Treenoc: not "Snag 1 ... Snag C")', () => {
    const treenoc = firstRunShortLine(DEFAULT_BINDINGS, true, true, ['Snag', 'Branches'], 0);
    expect(treenoc).toContain('Snag C or 1, Branches 2, Dash 7');
    expect(treenoc.match(/Snag/g)).toHaveLength(1);
    const curomo = firstRunShortLine(DEFAULT_BINDINGS, true, true, ['Bolt', 'Snag'], 1);
    expect(curomo).toContain('Bolt 1, Snag C or 2, Dash 7');
    expect(curomo.match(/Snag/g)).toHaveLength(1);
  });

  it.each([450, 500, 720])('is the one-line form in a window %i px tall, so it covers little of the arena (tips-card-small-windows-1228)', (h) => {
    const was = window.innerHeight;
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
    const card = firstRunHint(memory());
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: was });
    expect([...(card?.querySelectorAll('p') ?? [])].map((p) => p.className)).toEqual(['firstRunOne']);
  });

  it('is the one-line form for two players in a tall window too, so it stays above both heroes (tips-card-large-windows-1228)', () => {
    const was = window.innerHeight;
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1080 });
    const card = firstRunHint(memory(), 1000, (go) => { go(); }, true, undefined, true, undefined, DEFAULT_BINDINGS, true);
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: was });
    expect([...(card?.querySelectorAll('p') ?? [])].map((p) => p.className)).toEqual(['firstRunOne']);
  });

  it('names the live keys', () => {
    expect(firstRunLines({ ...DEFAULT_BINDINGS, dash: ['KeyV'] }).join(' ')).toContain('Dash with V');
  });

  it('does not ask for a full Super meter: one of its bars pays for a super', () => {
    // A super costs one bar (SUPER_COST = METER_BAR in core/data/arcade.ts) and the meter holds several.
    expect(METER_BARS).toBeGreaterThan(1);
    expect(firstRunLines(DEFAULT_BINDINGS).join(' ')).toContain(`Fill one bar of the Super meter, then press ${String(actionKeyLabel(DEFAULT_BINDINGS, 'super'))}.`);
  });

  it('names every key exactly as the action bar labels it (Dash 7, Guard 6, Super 5, Tag 9, Cleanse =)', () => {
    const text = firstRunLines(DEFAULT_BINDINGS).join(' ');
    expect(text).toContain('Attack with 1 or Space.');
    expect(text).toContain('Second attack with 2 or Enter.');
    const named = firstRunLines(DEFAULT_BINDINGS, true, undefined, true, ['Blast', 'Flame']).join(' ');
    expect(named).toContain('Blast with 1 or Space. Flame with 2 or Enter.');
    expect(named).not.toMatch(/Strike|Special/);
    expect(text).toContain('Snag with C');
    expect(text).toContain('Dash with 7;');
    expect(text).toContain('hold 6 to Guard');
    expect(text).toContain('press 5.');
    expect(text).toContain('Tag with 9 ');
    expect(text).toContain('press = to Cleanse');
    for (const a of ['slot1', 'dash', 'guard', 'super', 'slot3', 'cleanse'] as const) expect(actionKeyLabel(DEFAULT_BINDINGS, a)).toMatch(/\S/);
    expect(Object.values(labelsFromBindings(DEFAULT_BINDINGS))).toEqual(expect.arrayContaining(['7', '6', '5', '=']));
  });

  it('describes the live keys and uses no banned word', () => {
    const keys = firstRunLines(DEFAULT_BINDINGS).join(' ');
    expect(keys).toContain('Up/W');
    expect(keys).not.toMatch(/stick|tap/i);
    expect(keys).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('names Snag only for a side that has it (Treenoc, Wispera, Curomo, Echo)', () => {
    expect(anySnag(['sindarosa', 'pax'])).toBe(false);
    expect(anySnag(['sindarosa', 'treenoc'])).toBe(true);
    expect(firstRunLines(DEFAULT_BINDINGS, false).join(' ')).not.toMatch(/snag/i);
    expect(firstRunLines(DEFAULT_BINDINGS, true).join(' ')).toMatch(/snag/i);
  });

  it('names the key of the own Snag box as Snag, so the card and the bar agree (Echo: 1 is Snag)', () => {
    const echo = firstRunLines(DEFAULT_BINDINGS, true, 0).join(' ');
    expect(echo).toContain('Snag with C or 1');
    expect(echo).not.toContain('Attack with 1');
    expect(echo).toContain('Attack with 2 or Enter');
    const curomo = firstRunLines(DEFAULT_BINDINGS, true, 1).join(' ');
    expect(curomo).toContain('Snag with C or 2');
    expect(curomo).toContain('Attack with 1 or Space');
  });
});

