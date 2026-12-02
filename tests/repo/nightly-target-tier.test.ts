import { describe, expect, it } from 'vitest';
import { chooseTarget } from '../../tools/ci/nightly-target';

const SHA = 'a'.repeat(40);

describe('chooseTarget already-tested skip compares the tier', () => {
  it('an important run on X does not block a rest or full submit on X', () => {
    expect(chooseTarget({ tip: SHA, prevNightSha: SHA, prevNightTier: 'important', tier: 'rest' }).skip).toBe(false);
    expect(chooseTarget({ tip: SHA, prevNightSha: SHA, prevNightTier: 'important', tier: 'full' }).skip).toBe(false);
  });
  it('a same-tier rerun is still skipped', () => {
    expect(chooseTarget({ tip: SHA, prevNightSha: SHA, prevNightTier: 'important', tier: 'important' }).skip).toBe(true);
  });
  it('a previous full run (or an untiered row) covers any tier', () => {
    expect(chooseTarget({ tip: SHA, prevNightSha: SHA, prevNightTier: 'full', tier: 'rest' }).skip).toBe(true);
    expect(chooseTarget({ tip: SHA, prevNightSha: SHA, tier: 'rest' }).skip).toBe(true);
  });
});
