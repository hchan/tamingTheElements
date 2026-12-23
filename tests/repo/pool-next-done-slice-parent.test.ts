/** A done slice (`x-big-feature-dark`) must not hide its open parent (`x-big-feature`) in `pool:check --next`; a done parent still hides an open longer variant. */
import { describe, expect, it } from 'vitest';
import { hasDoneTwin } from '../../tools/ci/pool-check-next';
import { doneTwinOf } from '../../tools/ci/pool-check-prefilter';

describe('done twin vs slice suffix', () => {
  it('an open parent is not hidden by a done slice with a suffix', () => {
    const done = new Set(['x-big-feature-dark', 'signature-slot3-echo-rokcore']);
    expect(hasDoneTwin('x-big-feature', done)).toBe(false);
    expect(hasDoneTwin('signature-slot3-echo', done)).toBe(false);
    expect(doneTwinOf('x-big-feature', done)).toBeUndefined();
  });
  it('exact slug and a done parent hiding an open longer variant still count', () => {
    expect(hasDoneTwin('x-big-feature', new Set(['x-big-feature']))).toBe(true);
    expect(hasDoneTwin('x-big-feature-minus-1', new Set(['x-big-feature']))).toBe(true);
    expect(doneTwinOf('x-big-feature-minus-1', new Set(['x-big-feature']))).toBe('x-big-feature');
  });
});
