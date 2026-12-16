import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { precheck as direct, treeOf } from '../../tools/ci/nightly-e2e-precheck';
import { precheck as reExported } from '../../tools/ci/nightly-e2e';

describe('nightly-e2e precheck split', () => {
  it('precheck lives in nightly-e2e-precheck.ts and is re-exported unchanged', () => {
    expect(reExported).toBe(direct);
    expect(typeof treeOf).toBe('function');
  });
  it('nightly-e2e.ts stays at 460 lines or fewer', () => {
    expect(readFileSync('tools/ci/nightly-e2e.ts', 'utf8').split('\n').length).toBeLessThanOrEqual(461);
  });
});
