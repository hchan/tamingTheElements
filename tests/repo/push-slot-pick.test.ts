import { describe, expect, it } from 'vitest';
import { pickSlot23Sha, type PickInput } from '../../tools/ci/push-slot-pick';

const NOW = new Date(2026, 11, 11, 23, 0, 0).getTime();
const H = 3_600_000;
const G = 'g'.repeat(40);
const P = 'p'.repeat(40);
const pre = (sha: string, pass = true) => ({ schema: 1 as const, sha, pass, finishedAt: new Date(2026, 11, 11, 22, 40).toISOString() });
// Defaults: PC gate red, G is the PC green, on main, descends origin, not on origin.
const inp = (o: Partial<PickInput> = {}): PickInput => ({
  pre: undefined, pcState: 'red', pcSha: 'r'.repeat(40), pcLastGreen: G, pcGreenFinishedAt: NOW - 3 * H, now: NOW, originSha: 'origin/main',
  isAncestor: (a, b) => !(a === G && b === 'origin/main'), ...o,
});
const blocker = (s: string) => ({ blocker: expect.stringContaining(s) as string });

describe('pickSlot23Sha', () => {
  it('no precheck row: picks the PC green', () => {
    expect(pickSlot23Sha(inp())).toEqual({ sha: G, source: 'pc-green' });
  });
  it('precheck pass with PC green at that sha: source precheck', () => {
    expect(pickSlot23Sha(inp({ pre: pre(P), pcState: 'pass', pcSha: P }))).toEqual({ sha: P, source: 'precheck' });
  });
  it('precheck pass at the PC-green sha itself: source precheck', () => {
    expect(pickSlot23Sha(inp({ pre: pre(G), pcState: 'pass', pcSha: G }))).toEqual({ sha: G, source: 'precheck' });
  });
  it('a PC green older than 48 h blocks', () => {
    expect(pickSlot23Sha(inp({ pcGreenFinishedAt: NOW - 49 * H }))).toMatchObject(blocker('older than 48 h'));
    expect(pickSlot23Sha(inp({ pcGreenFinishedAt: NOW - 47 * H }))).toMatchObject({ sha: G });
  });
  it('unknown age blocks', () => {
    expect(pickSlot23Sha(inp({ pcGreenFinishedAt: undefined }))).toHaveProperty('blocker');
  });
  it('already on origin blocks', () => {
    expect(pickSlot23Sha(inp({ isAncestor: () => true }))).toMatchObject(blocker('already on origin'));
  });
  it('not on main blocks', () => {
    expect(pickSlot23Sha(inp({ isAncestor: (a, b) => b !== 'main' && !(a === G && b === 'origin/main') }))).toMatchObject(blocker('not on main'));
  });
  it('not a descendant of origin/main blocks', () => {
    expect(pickSlot23Sha(inp({ isAncestor: (a, b) => a === G && b === 'main' }))).toMatchObject(blocker('not a descendant'));
  });
  it('no PC green at all blocks', () => {
    expect(pickSlot23Sha(inp({ pcLastGreen: null }))).toHaveProperty('blocker');
  });
  it('with no usable precheck row (a stale one is filtered out by the caller) the PC green still wins', () => {
    expect(pickSlot23Sha(inp({ pre: undefined, pcState: 'pass', pcSha: P }))).toMatchObject({ sha: G, source: 'pc-green' });
  });
  it('a red precheck for another sha blocks only that sha', () => {
    expect(pickSlot23Sha(inp({ pre: pre(P, false) }))).toEqual({ sha: G, source: 'pc-green' });
    expect(pickSlot23Sha(inp({ pre: pre(G, false) }))).toMatchObject(blocker('precheck failed'));
  });
});
