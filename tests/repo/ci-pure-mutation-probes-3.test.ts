import { describe, expect, it } from 'vitest';
import { pickSlot23Sha, type PickInput } from '../../tools/ci/push-slot-pick';
import { STALE_TARGET_MAX_AGE_MS } from '../../tools/ci/nightly-push-history';
import { pickGateGreen } from '../../tools/ci/nightly-gate-green-pick';
import { redsAreUnrelated } from '../../tools/ci/nightly-red-unrelated';

// Cases added after hand-mutation probes stayed green (ideas/done/mutation-probe-ci-nightly-1216.md).
describe('push-slot-pick probes', () => {
  const G = 'g'.repeat(40);
  const NOW = 1_800_000_000_000;
  const inp = (age: number): PickInput => ({
    pre: undefined, pcState: 'red', pcSha: null, pcLastGreen: G, pcGreenFinishedAt: NOW - age, now: NOW, originSha: 'origin/main',
    isAncestor: (a, b) => !(a === G && b === 'origin/main'),
  });
  it('a PC green exactly at the age limit is still picked, one ms over blocks', () => {
    expect(pickSlot23Sha(inp(STALE_TARGET_MAX_AGE_MS))).toEqual({ sha: G, source: 'pc-green' });
    expect(pickSlot23Sha(inp(STALE_TARGET_MAX_AGE_MS + 1))).toHaveProperty('blocker');
  });
});

describe('pickGateGreen probes', () => {
  const T = 'a'.repeat(40);
  it('the tested sha itself is refused even when ancestry is reflexive', () => {
    expect(pickGateGreen({ tested: T, pcGreen: T, anc: (a, b) => (a === b ? true : b === 'main' || a === 'origin/main' || (a === T && b === T)) })).toBeUndefined();
  });
  it('a sha of 39 characters is not a sha', () => {
    const g = 'b'.repeat(39);
    expect(pickGateGreen({ tested: T, pcGreen: g, anc: (a, b) => !(a === g && b === 'origin/main') })).toBeUndefined();
  });
});

describe('redsAreUnrelated probes', () => {
  const none = (): readonly string[] => [];
  it('a tsconfig change makes every red related', () => {
    expect(redsAreUnrelated(['tsconfig.app.json'], ['tests/e2e/a.spec.ts'], none)).toBe(false);
    expect(redsAreUnrelated(['tools/other.ts'], ['tests/e2e/a.spec.ts'], none)).toBe(true);
  });
  it('a directory import resolves to its index.ts', () => {
    expect(redsAreUnrelated(['tests/e2e/lib/index.ts'], ['tests/e2e/a.spec.ts'], () => ['./lib'])).toBe(false);
  });
});
