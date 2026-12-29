import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { workTreeFiles } from '../../tools/ci/changed-files';
import { closingLowTimeouts } from '../../tools/ci/timeout-guard-scan';
import { TEST_TIMEOUT_MS } from '../../vitest.config';

const root = resolve(import.meta.dirname, '../..');

describe('per-test timeouts', () => {
  it('none is below the global TEST_TIMEOUT_MS', () => {
    const files = workTreeFiles(['tests/**/*.test.ts', 'src/**/*.test.ts'], root);
    const low: string[] = [];
    for (const f of files) {
      // A closing `}, 60_000);` below the global TEST_TIMEOUT_MS times out under PC load; a deliberate cap carries `timeout-floor-ok: <why>`.
      for (const c of closingLowTimeouts(readFileSync(resolve(root, f), 'utf8'), TEST_TIMEOUT_MS)) low.push(`${f}: ${c.text}`);
    }
    expect(low).toEqual([]);
  });
});
