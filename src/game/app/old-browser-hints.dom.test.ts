// @vitest-environment happy-dom
// Safari 15 and Chrome before 105 have no container units: a position written in cqh is dropped, and the key list and the
// first-fight card landed below the arena, where #game clips them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropKeysHint, keysHint } from './arcade-keys-hint';
import { firstRunHint } from './first-run-hint';
import { memory } from './first-run-hint-kit';

afterEach(() => {
  dropKeysHint();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const withoutContainerUnits = (): void => {
  // happy-dom hands out a new `CSS` object on each read, so the global is replaced, not spied on.
  vi.stubGlobal('CSS', { supports: () => false });
};
/** The card for a one-player fight, or for two at one screen. */
const card = (two: boolean): HTMLElement | null =>
  firstRunHint(memory(), undefined, undefined, true, undefined, true, undefined, undefined, two);

describe('match hints without container units', () => {
  it('places the two-player key list by a share of the arena', () => {
    withoutContainerUnits();
    expect(keysHint().style.top).toBe('25%');
  });

  it('places the first-fight card above the action bar, higher for two players', () => {
    withoutContainerUnits();
    expect(card(false)?.style.bottom).toBe('14%');
    expect(card(true)?.style.bottom).toBe('23%');
  });

  it('leaves both to the stylesheet where the units work', () => {
    expect(keysHint().style.top).not.toBe('25%');
    expect(card(false)?.style.bottom).toBe('');
  });
});
