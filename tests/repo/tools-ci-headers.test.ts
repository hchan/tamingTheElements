import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(__dirname, '..', '..', 'tools', 'ci');

describe('tools/ci header comments', () => {
  it('every tools/ci/*.ts has a comment in its first 3 lines', () => {
    const missing = readdirSync(DIR)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => {
        const head = readFileSync(join(DIR, f), 'utf8').split('\n').slice(0, 3);
        return !head.some((l) => /^\s*(\/\/|\/\*)/.test(l));
      });
    expect(missing).toEqual([]);
  });
});
