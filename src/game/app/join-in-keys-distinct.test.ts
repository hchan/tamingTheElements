import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, bindSteal, type Bindings } from '../platform/input/bindings';
import { joinerKeys } from './join-in-keys';
import { joinKeyFor } from './join-in-screen';

/** Player 1 attacks with U and O: the friend's pick falls back to the join key, J, which was also their move-left key. */
describe("the friend's picker keys after Player 1 rebinds", () => {
  const attacks: Bindings = bindSteal(bindSteal(DEFAULT_BINDINGS, 'slot1', 0, 'KeyU'), 'slot2', 0, 'KeyO');

  it('gives move left, move right and pick three different keys', () => {
    const { back, on, take } = joinerKeys(attacks, joinKeyFor(attacks));
    expect(take).toBe('KeyJ');
    expect(back).toBe('KeyI');
    expect(new Set([back, on, take]).size).toBe(3);
  });

  it('leaves the usual keys alone', () => {
    expect(joinerKeys(DEFAULT_BINDINGS, joinKeyFor(DEFAULT_BINDINGS))).toEqual({ back: 'KeyJ', on: 'KeyL', take: 'KeyU' });
  });
});
