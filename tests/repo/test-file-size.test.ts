import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Size bar for test and spec files (owner, 2026-11-27): every tracked *.test.ts / *.spec.ts stays within LIMIT
// physical lines (wc -l), like the production files in file-size.test.ts. Split by topic into sibling files and put
// shared helpers in a non-test *-kit.ts / *-testkit.ts leaf instead of growing a file past the bar.
import { repoRoot as root } from './helpers/repo-root';
const LIMIT = 500;

function lineCount(file: string): number {
  const text = readFileSync(resolve(root, file), 'utf8');
  return text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

const files = execFileSync('git', ['ls-files', '*.test.ts', '*.spec.ts'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => f !== '');

describe('size rule: test and spec files', () => {
  it('finds the test files', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it.each(files)('%s is within the line limit', (f) => {
    expect(lineCount(f), `${f} is over ${String(LIMIT)} lines; split it into sibling files`).toBeLessThanOrEqual(LIMIT);
  });
});
