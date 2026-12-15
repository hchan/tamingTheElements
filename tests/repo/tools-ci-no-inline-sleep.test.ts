import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Ratchet: tools/ci imports `sleep` from tools/sleep.ts instead of an inline `new Promise(... setTimeout ...)` delay.
// Allowlist = files that still have it; shrink it, never grow it.
const ALLOWED = new Set(['merge-queue.ts', 'gate-fast-dedupe.ts']);
const INLINE = /new Promise\([^)]*\)\s*=>\s*setTimeout\(\s*\w+\s*,\s*\w+\s*\)/;

describe('tools/ci inline promise sleep', () => {
  it('only allowlisted files define one', () => {
    const dir = join(__dirname, '../../tools/ci');
    const hits = readdirSync(dir)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => INLINE.test(readFileSync(join(dir, f), 'utf8')));
    expect(hits.filter((f) => !ALLOWED.has(f))).toEqual([]);
    expect(hits.filter((f) => ALLOWED.has(f)).length).toBe(ALLOWED.size);
  });
});
