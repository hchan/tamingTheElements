import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const DOCS = ['docs/PARITY.md', 'docs/legacy/KNOWN-BUGS.md'];
const TEST_PATH = /\b(?:tests|src)\/[A-Za-z0-9_./-]+\.test\.ts\b/g;

/** Every test-file path cited anywhere in the doc (prose, rows, open items) that does not exist. */
function missingCitations(doc: string, exists: (p: string) => boolean): string[] {
  return [...new Set(doc.match(TEST_PATH) ?? [])].filter((p) => !exists(p));
}

describe('parity docs cite real test files', () => {
  for (const d of DOCS) {
    it(`${d}: every cited *.test.ts path exists`, () => {
      const text = readFileSync(resolve(root, d), 'utf8');
      expect(missingCitations(text, (p) => existsSync(resolve(root, p)))).toEqual([]);
    });
  }

  it('flags a planted missing path', () => {
    expect(missingCitations('see `tests/repo/nope-does-not-exist.test.ts`', () => false)).toEqual([
      'tests/repo/nope-does-not-exist.test.ts',
    ]);
  });
});
