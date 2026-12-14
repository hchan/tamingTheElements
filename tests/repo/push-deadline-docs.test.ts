import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('push-deadline re-verify path is documented', () => {
  for (const file of ['docs/OPTIMISTIC-CI.md', 'docs/TESTING.md']) {
    it(`${file} names push-deadline.ts, reverifyOf and the 20 h trigger`, () => {
      const text = read(file);
      expect(text).toContain('push-deadline.ts');
      expect(text).toContain('reverifyOf');
      expect(text).toMatch(/\b20 h\b/);
    });
  }
});
