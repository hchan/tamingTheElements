import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_AGE_MS } from '../../tools/ci/gate-cache';

describe('gate skip cache max age', () => {
  it('MAX_AGE_MS is 12 hours', () => {
    expect(MAX_AGE_MS).toBe(12 * 3600_000);
  });

  it('docs/TESTING.md states the same max age', () => {
    const doc = readFileSync('docs/TESTING.md', 'utf8');
    expect(doc).toContain(`max age ${String(MAX_AGE_MS / 3600_000)} h`);
  });
});
