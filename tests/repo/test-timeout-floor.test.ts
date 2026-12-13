import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_TIMEOUT_MS } from '../../vitest.config';

const root = resolve(import.meta.dirname, '../..');

// A per-test or per-hook numeric timeout (`}, 60_000);` closing an it/describe/beforeAll) below the global TEST_TIMEOUT_MS
// overrides it and times out under PC load (core-bans took 128 s and hit its 60 s override). Raise it or drop it.
// Values under 1000 are call arguments, not timeouts; a deliberately short cap carries a `timeout-floor-ok: <why>` comment.
const closing = /^\s*\}, ?([0-9_]+)\);?(?!.*timeout-floor-ok).*$/gm;
const MIN_TIMEOUT_MS = 1000;

describe('per-test timeouts', () => {
  it('none is below the global TEST_TIMEOUT_MS', () => {
    const files = execFileSync('git', ['ls-files', 'tests/**/*.test.ts', 'src/**/*.test.ts'], { timeout: 60_000, cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    const low: string[] = [];
    for (const f of files) {
      const text = readFileSync(resolve(root, f), 'utf8');
      for (const m of text.matchAll(closing)) {
        const ms = Number((m[1] ?? '').replaceAll('_', ''));
        if (ms >= MIN_TIMEOUT_MS && ms < TEST_TIMEOUT_MS) low.push(`${f}: ${m[0].trim()}`);
      }
    }
    expect(low).toEqual([]);
  });
});
