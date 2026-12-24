import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { DefenceFx, LINES, type DefenceSink } from './defence-fx';

/**
 * Moved from tests/e2e/arcade-defence.spec.ts ("a guard break is spoken"): the exact words the live region carries for the
 * player's and the enemy's guard break and parry.
 */
const ev = (kind: number, target: number): SimEvent => ({ tick: 5, sourceId: 9, kind: kind as SimEvent['kind'], seq: 1, target });

function spoken(events: SimEvent[]): string[] {
  const said: string[] = [];
  const noop = (): void => undefined;
  const sink: DefenceSink = { ghosts: noop, sparks: noop, ring: noop, flash: noop, pop: noop, say: (l) => { said.push(l.text); } };
  new DefenceFx(sink, { reducedMotion: () => false, teamOf: (id) => id }).consume(events);
  return said;
}

describe('defence live-region lines', () => {
  it('the player\'s guard break says "Your guard broke."', () => {
    expect(spoken([ev(SimEventKind.guardBroken, 0)])).toEqual(['Your guard broke.']);
    expect(LINES.breakMine.text).toBe('Your guard broke.');
  });

  it('the enemy\'s guard break is spoken as the enemy\'s, not the player\'s', () => {
    const said = spoken([ev(SimEventKind.guardBroken, 1)]);
    expect(said).toEqual([LINES.breakFoe.text]);
    expect(said[0]).not.toBe('Your guard broke.');
  });
});
