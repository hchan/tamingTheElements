import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const E2E = join(__dirname, '..', 'e2e');

describe('ARENA_READY', () => {
  it('is defined only in tests/e2e/support/wait.ts, never redefined per spec', () => {
    const own = readdirSync(E2E)
      .filter((f) => f.endsWith('.spec.ts'))
      .filter((f) => /^\s*(export\s+)?const\s+ARENA_READY\b/m.test(readFileSync(join(E2E, f), 'utf8')));
    expect(own).toEqual([]);
  });
});
