import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXTRA_TESTS_BY_FILE } from '../../tools/ci/data-file-tests';

const root = resolve(__dirname, '../..');

describe('EXTRA_TESTS_BY_FILE', () => {
  it('maps the e2e durations file to its tier test', () => {
    expect(EXTRA_TESTS_BY_FILE).toEqual({ 'tools/ci/e2e-durations.json': ['tests/repo/test-tiers.test.ts'] });
  });

  it('names only data files and tests that exist on disk', () => {
    const missing: string[] = [];
    for (const [file, tests] of Object.entries(EXTRA_TESTS_BY_FILE)) {
      if (!existsSync(resolve(root, file))) missing.push(file);
      for (const t of tests) if (!existsSync(resolve(root, t))) missing.push(t);
    }
    expect(missing).toEqual([]);
  });
});
