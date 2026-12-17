import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/BRANCHING.md', 'utf8');

describe('docs/BRANCHING.md matches the merge-main and Pages-deploy practice', () => {
  it('names push-slot and long-gate-verdict', () => {
    expect(doc).toContain('push-slot');
    expect(doc).toContain('long-gate-verdict');
  });
  it('no longer says main is never merged into a branch', () => {
    expect(doc).not.toContain('never merged into a branch');
  });
});
