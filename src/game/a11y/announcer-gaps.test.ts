import { SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { announcementsFor, tagNotReady } from './announcer';

const ev = (kind: SimEvent['kind'], extra: Record<string, number> = {}): SimEvent => ({
  ...extra,
  tick: 1,
  sourceId: 0,
  kind,
  seq: 0,
});

describe('matchEnded round score suffix', () => {
  const text = (extra: Record<string, number>): string | undefined => announcementsFor([ev(SimEventKind.matchEnded, extra)])[0]?.text;
  it('adds "Rounds X to Y." when the round score is carried', () => {
    expect(text({ winner: 0, won0: 2, won1: 1 })).toBe('Victory. You won the match. Rounds 2 to 1.');
    expect(text({ winner: 1, won0: 0, won1: 2 })).toBe('Defeat. You lost the match. Rounds 0 to 2.');
    expect(text({ winner: -1, won0: 1, won1: 1 })).toBe('The match ended in a draw. Rounds 1 to 1.');
  });
  it('reads a missing won1 as 0 and adds no suffix without won0', () => {
    expect(text({ winner: 0, won0: 2 })).toBe('Victory. You won the match. Rounds 2 to 0.');
    expect(text({ winner: 0 })).toBe('Victory. You won the match.');
  });
});

describe('tagNotReady rounding', () => {
  it('rounds up per second: 1..50 ticks is 1 second, 51 is 2 seconds', () => {
    expect(tagNotReady(50)?.text).toBe('Tag ready in 1 second.');
    expect(tagNotReady(51)?.text).toBe('Tag ready in 2 seconds.');
    expect(tagNotReady(-5)).toBeUndefined();
  });
});

describe('elementalCast with an empty or invalid element', () => {
  it('stays silent for element 0 and a negative element', () => {
    expect(announcementsFor([ev(SimEventKind.elementalCast, { team: 0, element: 0 })])).toEqual([]);
    expect(announcementsFor([ev(SimEventKind.elementalCast, { team: 0, element: -1 })])).toEqual([]);
  });
});
