import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_FLAGS, SIM_VERSION, type SaveV2 } from '@core/menu-index';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { MatchEnd } from '../scenes/launch';
import { slugOf, toCoreSetup, toOutcome } from './flow-helpers';

const ui = (over: Record<string, unknown> = {}): UiSetup =>
  ({
    mode: 'battle',
    heroes: [
      { id: 7, characterName: 'Fire Drake', experience: 30 },
      { id: 9, characterName: 'Treenoc', experience: 0 },
    ],
    opponents: [{ id: 1, characterName: 'Water Imp', experience: 5 }],
    ...over,
  }) as unknown as UiSetup;

const end = (over: Partial<MatchEnd> = {}): MatchEnd => ({ winner: 0, activeSlot: 0, capturedIndices: [], ...over });
const garrison = (ids: number[]): Pick<SaveV2, 'garrison'> => ({ garrison: ids.map((id) => ({ id })) }) as unknown as Pick<SaveV2, 'garrison'>;
const saveOf = (chapter: number): Pick<SaveV2, 'chapter' | 'difficulty'> =>
  ({ chapter, difficulty: 'hard' }) as unknown as Pick<SaveV2, 'chapter' | 'difficulty'>;

describe('slugOf', () => {
  it('lowercases and hyphenates spaces', () => {
    expect(slugOf('Fire Drake')).toBe('fire-drake');
    expect(slugOf('Treenoc')).toBe('treenoc');
  });
  it('replaces every space, keeps empty and already-slugged input', () => {
    expect(slugOf('A B C')).toBe('a-b-c');
    expect(slugOf('')).toBe('');
    expect(slugOf('fire-drake')).toBe('fire-drake');
  });
});

describe('toCoreSetup', () => {
  it('maps heroes to p1 and opponents to p2 in order with xp', () => {
    const s = toCoreSetup(ui(), saveOf(2), 42);
    expect(s.simVersion).toBe(SIM_VERSION);
    expect(s.seed).toBe(42);
    expect(s.difficulty).toBe('hard');
    expect(s.p1.map((p) => [p.character, p.xp])).toEqual([['fire-drake', 30], ['treenoc', 0]]);
    expect(s.p2.map((p) => [p.character, p.xp])).toEqual([['water-imp', 5]]);
  });
  it('defaults flags and accepts an override', () => {
    expect(toCoreSetup(ui(), saveOf(1), 1).flags).toBe(DEFAULT_SIM_FLAGS);
    const flags = { ...DEFAULT_SIM_FLAGS };
    expect(toCoreSetup(ui(), saveOf(1), 1, flags).flags).toBe(flags);
  });
  it('clamps chapter to 1..5', () => {
    expect(toCoreSetup(ui(), saveOf(0), 1).chapter).toBe(1);
    expect(toCoreSetup(ui(), saveOf(-3), 1).chapter).toBe(1);
    expect(toCoreSetup(ui(), saveOf(3), 1).chapter).toBe(3);
    expect(toCoreSetup(ui(), saveOf(5), 1).chapter).toBe(5);
    expect(toCoreSetup(ui(), saveOf(9), 1).chapter).toBe(5);
  });
  it('handles empty rosters', () => {
    const s = toCoreSetup(ui({ heroes: [], opponents: [] }), saveOf(1), 1);
    expect(s.p1).toEqual([]);
    expect(s.p2).toEqual([]);
  });
});

describe('toOutcome', () => {
  it('reports the garrison index of the active hero, not the battle slot', () => {
    const o = toOutcome(ui(), garrison([3, 9, 7]), end({ activeSlot: 1, capturedIndices: [0] }));
    expect(o.activeIndex).toBe(1);
    expect(toOutcome(ui(), garrison([3, 9, 7]), end({ activeSlot: 0 })).activeIndex).toBe(2);
    expect(o.capturedIndices).toEqual([0]);
    expect(o.practice).toBe(false);
  });
  it('gives -1 when the hero is missing from the garrison or the slot is out of range', () => {
    expect(toOutcome(ui(), garrison([1, 2]), end()).activeIndex).toBe(-1);
    expect(toOutcome(ui(), garrison([7]), end({ activeSlot: 5 })).activeIndex).toBe(-1);
  });
  it('a drawn battle goes to the CPU, a drawn practice stays a draw', () => {
    expect(toOutcome(ui(), garrison([7]), end({ winner: -1 })).winner).toBe(1);
    const p = toOutcome(ui({ mode: 'practice' }), garrison([7]), end({ winner: -1 }));
    expect(p.winner).toBe(-1);
    expect(p.practice).toBe(true);
  });
  it('passes decisive winners through', () => {
    expect(toOutcome(ui(), garrison([7]), end({ winner: 0 })).winner).toBe(0);
    expect(toOutcome(ui(), garrison([7]), end({ winner: 1 })).winner).toBe(1);
  });
});
