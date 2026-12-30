// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstRunHint } from './first-run-hint';
import { memory } from './first-run-hint-kit';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { P2_BINDINGS } from '../input/local-two';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { forgetJoinedPad, keepSeats } from '../platform/input/pad-join';

/** The "First blood" card of a two-player fight names one player's controls, so it has to say whose. */
afterEach(() => {
  resetPadUsed();
  document.body.replaceChildren();
});

const line = (card: HTMLElement | null): string => card?.querySelector('.firstRunOne, p')?.textContent ?? '';
/** The card as arcade-versus builds it: Player 1's keys (none when they came by pad) and the one-line form for two players. */
const card = (two: boolean, keys: typeof DEFAULT_BINDINGS | undefined): HTMLElement | null =>
  firstRunHint(memory(), 1000, (go) => { go(); }, true, undefined, true, undefined, keys, two);

describe('the first fight card with two players', () => {
  it('says the keys it names are Player 1\'s', () => {
    expect(line(card(true, DEFAULT_BINDINGS))).toMatch(/^Player 1: Move /);
  });

  it('says the pad buttons it names are Player 1\'s', () => {
    notePadUsed();
    expect(line(card(true, undefined))).toMatch(/^Player 1: Move with the left stick/);
  });

  it('names no player in a fight against the computer', () => {
    expect(line(card(false, undefined))).not.toContain('Player');
  });
});

/** Player 2's hands on the keyboard or their pad must not take away the card Player 1 is reading. */
describe('the first fight card while Player 2 presses', () => {
  const before = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  afterEach(() => {
    vi.useRealTimers();
    if (before) Object.defineProperty(navigator, 'getGamepads', before);
    else delete (navigator as { getGamepads?: unknown }).getGamepads;
  });
  const faded = (c: HTMLElement): boolean => c.classList.contains('firstRunFade');
  const press = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); };
  const shown = (keys: typeof DEFAULT_BINDINGS | undefined): HTMLElement => {
    const c = card(true, keys) as HTMLElement;
    document.body.append(c);
    return c;
  };

  it.each([['keys', DEFAULT_BINDINGS], ['a pad', undefined]])('stays at Player 2\'s keys when Player 1 came by %s', (_by, keys) => {
    const c = shown(keys);
    for (const code of Object.values(P2_BINDINGS).flat()) press(code);
    expect(faded(c)).toBe(false);
  });

  it('leaves at Player 1\'s own key', () => {
    const c = shown(DEFAULT_BINDINGS);
    press('KeyW');
    expect(faded(c)).toBe(true);
  });

  it.each([['Player 2', 1, false], ['Player 1', 0, true]])('with both on pads, after %s presses it has faded: %s', (_who, pad, leaves) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    let down = -1;
    const at = (index: number): unknown => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0], buttons: [{ pressed: down === index, value: down === index ? 1 : 0 }] });
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [at(0), at(1)] });
    keepSeats(new Map([[0, { index: 0, id: 'pad 0' }], [1, { index: 1, id: 'pad 1' }]]));
    notePadUsed();
    const c = shown(undefined);
    vi.advanceTimersByTime(100);
    down = pad;
    vi.advanceTimersByTime(100);
    forgetJoinedPad();
    expect(faded(c)).toBe(leaves);
  });

  it('stays at a pad press while Player 1 plays by keys, the pad being the other player\'s', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    let down = false;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: [{ pressed: down, value: down ? 1 : 0 }] }] });
    const c = shown(DEFAULT_BINDINGS);
    vi.advanceTimersByTime(100);
    down = true;
    vi.advanceTimersByTime(100);
    expect(faded(c)).toBe(false);
  });
});
