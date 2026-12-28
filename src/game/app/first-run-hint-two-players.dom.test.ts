// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { firstRunHint } from './first-run-hint';
import { memory } from './first-run-hint-kit';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';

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
