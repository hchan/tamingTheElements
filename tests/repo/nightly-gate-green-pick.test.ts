import { describe, expect, it } from 'vitest';
import { pickGateGreen } from '../../tools/ci/nightly-gate-green-pick';

const T = 'a'.repeat(40);
const G = 'b'.repeat(40);
const edges = (set: string[]) => (a: string, b: string): boolean => set.includes(`${a}>${b}`);
const ok = [`${T}>${G}`, `origin/main>${G}`, `${G}>main`];

describe('pickGateGreen: push source when gate:commit is red on the stale tested sha', () => {
  it('picks the PC green that descends tested, fast-forwards origin and sits on main', () => {
    expect(pickGateGreen({ tested: T, pcGreen: G, anc: edges(ok) })?.sha).toBe(G);
  });
  it('refuses a missing, malformed or identical PC green', () => {
    expect(pickGateGreen({ tested: T, pcGreen: null, anc: edges(ok) })).toBeUndefined();
    expect(pickGateGreen({ tested: T, pcGreen: 'abc', anc: edges(ok) })).toBeUndefined();
    expect(pickGateGreen({ tested: G, pcGreen: G, anc: edges(ok) })).toBeUndefined();
  });
  it('refuses one that does not descend tested, is not on main, diverged from origin, or is already in origin', () => {
    for (const drop of [`${T}>${G}`, `${G}>main`, `origin/main>${G}`]) expect(pickGateGreen({ tested: T, pcGreen: G, anc: edges(ok.filter((e) => e !== drop)) })).toBeUndefined();
    expect(pickGateGreen({ tested: T, pcGreen: G, anc: edges([...ok, `${G}>origin/main`]) })).toBeUndefined();
  });
  it('refuses a PC green with new browser reds', () => {
    expect(pickGateGreen({ tested: T, pcGreen: G, anc: edges(ok), newRed: (g) => g === G })).toBeUndefined();
  });
});
