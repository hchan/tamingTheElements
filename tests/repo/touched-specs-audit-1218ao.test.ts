import { describe, expect, it } from 'vitest';
import { maxOrphans, orphanMessage, orphanSpecs, parsePositive } from '../../tools/ci/touched-specs';

// Weak-assertion audit of tests/repo/touched-specs.test.ts "has few orphans" (length <= max) and parsePositive.
describe('touched-specs guard audit', () => {
  const rules = { broadAlways: ['smoke.spec.ts'], areas: [{ specs: ['mapped.spec.ts'] }] };
  it('orphanSpecs reports exactly the unmapped, stem-unmatched specs', () => {
    const all = ['smoke.spec.ts', 'mapped.spec.ts', 'hud.spec.ts', 'hud-extra.spec.ts', 'lonely.spec.ts'];
    expect(orphanSpecs(all, rules, ['src/ui/hud.ts'])).toEqual(['lonely.spec.ts']);
  });
  it('a src stem does not select a spec that merely shares a prefix without a dash', () => {
    expect(orphanSpecs(['hudson.spec.ts'], { broadAlways: [], areas: [] }, ['src/ui/hud.ts'])).toEqual(['hudson.spec.ts']);
  });
  it('orphanMessage is empty at the limit and non-empty one past it', () => {
    const at = Array.from({ length: maxOrphans }, (_, i) => `s${String(i)}.spec.ts`);
    expect(orphanMessage(at)).toBe('');
    expect(orphanMessage([...at, 'extra.spec.ts'])).toContain('extra.spec.ts');
  });
  it.fails('parsePositive rejects an integer too large to be exact', () => {
    expect(() => parsePositive('--budget', '99999999999999999999')).toThrow(/--budget/);
  });
});
