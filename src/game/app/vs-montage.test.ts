import { describe, expect, it } from 'vitest';
import { BACKDROP_MS, CARD_MS, REVEAL_MS, matchEndMontagePlan, vsMontagePlan, type MontageHero } from './vs-montage';

const hero = (id: string, element: string): MontageHero => ({ id, element });
const L = [hero('a', 'fire'), hero('b', 'water'), hero('c', 'earth')];
const R = [hero('x', 'air'), hero('y', 'fire'), hero('z', 'water')];

describe('vsMontagePlan', () => {
  it('1v1: backdrop, left, right, intro with end-to-end timing', () => {
    const p = vsMontagePlan(L.slice(0, 1), R.slice(0, 1), 'earth', false);
    expect(p.map((s) => s.kind)).toEqual(['backdrop', 'reveal', 'reveal', 'intro']);
    expect(p[0]).toMatchObject({ slot: 'team', element: 'earth', startMs: 0, durationMs: BACKDROP_MS });
    expect(p[1]).toMatchObject({ side: 'left', hero: 'a', element: 'fire', startMs: BACKDROP_MS, durationMs: REVEAL_MS });
    expect(p[2]).toMatchObject({ side: 'right', hero: 'x', element: 'air', startMs: BACKDROP_MS + REVEAL_MS });
    expect(p[3]).toMatchObject({ startMs: BACKDROP_MS + 2 * REVEAL_MS, durationMs: CARD_MS });
  });
  it.each([2, 3])('%iv%i alternates left and right', (n) => {
    const p = vsMontagePlan(L.slice(0, n), R.slice(0, n), 'fire', false);
    const reveals = p.filter((s) => s.kind === 'reveal');
    expect(reveals.map((s) => (s as { side: string }).side)).toEqual(Array.from({ length: 2 * n }, (_, i) => (i % 2 === 0 ? 'left' : 'right')));
    expect(p).toHaveLength(2 * n + 2);
    expect(p[0]?.kind).toBe('backdrop');
    expect(p[p.length - 1]?.kind).toBe('intro');
    const starts = p.map((s) => s.startMs ?? -1);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
  it('leaves out unknown heroes and unknown stages', () => {
    const p = vsMontagePlan([hero('a', 'fire'), hero('b', 'void')], [hero('x', 'plasma')], 'void', false);
    expect(p.map((s) => s.kind)).toEqual(['reveal', 'intro']);
    expect(p[0]).toMatchObject({ hero: 'a', startMs: 0 });
  });
  it('reduced motion gives one untimed still', () => {
    expect(vsMontagePlan(L, R, 'fire', true)).toEqual([{ kind: 'intro' }]);
  });
  it('is deterministic', () => {
    expect(vsMontagePlan(L, R, 'water', false)).toEqual(vsMontagePlan(L, R, 'water', false));
  });
});

describe('matchEndMontagePlan', () => {
  it('picks win or lose for the hero element', () => {
    expect(matchEndMontagePlan('win', hero('a', 'fire'))[0]).toMatchObject({ kind: 'backdrop', slot: 'win', element: 'fire' });
    expect(matchEndMontagePlan('lose', hero('a', 'air'))[0]).toMatchObject({ kind: 'backdrop', slot: 'lose', element: 'air' });
  });
  it('a draw has no backdrop step', () => {
    const p = matchEndMontagePlan('draw', hero('a', 'fire'));
    expect(p.some((s) => s.kind === 'backdrop')).toBe(false);
    expect(p.map((s) => s.kind)).toEqual(['intro']);
  });
  it('unknown hero leaves the backdrop out; reduced motion is one still', () => {
    expect(matchEndMontagePlan('win', undefined).some((s) => s.kind === 'backdrop')).toBe(false);
    expect(matchEndMontagePlan('win', hero('a', 'fire'), true)).toEqual([{ kind: 'intro' }]);
  });
});
