import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scratchRoot } from './helpers/scratch-root';

describe('scratchRoot helper', () => {
  it('returns the cwd-relative .scratch folder and creates it', () => {
    const root = scratchRoot();
    expect(root).toBe(resolve('.scratch'));
    expect(existsSync(root)).toBe(true);
  });
});
