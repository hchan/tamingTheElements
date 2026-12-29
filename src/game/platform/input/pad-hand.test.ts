/** Which pad is the player's when the computer lists an idle device first (a spare pad, a wheel, a virtual pad). */
import { afterEach, describe, expect, it } from 'vitest';
import { createPressWatch, dropHand, takeHand, type PadSnapshot } from './pad-hand';
import { firstPad } from './pad-select';

const pad = (index: number, down: number[] = [], axes: number[] = [0, 0]): PadSnapshot => ({
  index,
  axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })),
});

afterEach(() => {
  dropHand();
});

describe('the pad in the player’s hands', () => {
  it('is the one they press a button on, whatever is listed first', () => {
    const watch = createPressWatch();
    const wheel = pad(0, [], [1, 0]); // rests off centre
    expect(watch([wheel, pad(1)])).toEqual([]);
    const presses = watch([wheel, pad(1, [0])]);
    expect(presses.map((p) => [p.pad.index, p.button])).toEqual([[1, true]]);
    for (const p of presses) takeHand(p.pad);
    expect(firstPad([wheel, pad(1)])?.index).toBe(1);
  });

  it('is not taken by a button already down when the pad is first seen, or held down since', () => {
    const watch = createPressWatch();
    expect(watch([pad(0, [9])])).toEqual([]);
    expect(watch([pad(0, [9])])).toEqual([]);
    // Plugged in again with the button still held: seen for the first time again.
    watch([null]);
    expect(watch([pad(0, [9])])).toEqual([]);
  });

  it('is stood in for while unplugged and is theirs again when it returns', () => {
    takeHand(pad(1));
    expect(firstPad([pad(0), null])?.index).toBe(0);
    expect(firstPad([pad(0), pad(1)])?.index).toBe(1);
  });
});
