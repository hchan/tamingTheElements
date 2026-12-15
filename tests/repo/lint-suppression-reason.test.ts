import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');

// Files that cannot take a reason line yet (frozen by the coordinator); remove an entry when its suppression gains a reason.
const ALLOW = new Set<string>([
  'tools/ci/nightly-fix-logic-claude.ts',
  // Lint fixtures that must stay bare: tests/lint/core-bans.test.ts lints them as inputs.
  'tests/lint/fixtures/bad.core.ts',
  'tests/lint/fixtures/bypass-self.core.ts',
]);

// A suppression comment: eslint-disable[-next-line|-line] or a ts directive, after a comment opener.
const DIRECTIVE = /(?:\/\/|\/\*)\s*(eslint-disable(?:-next-line|-line)?|@ts-expect-error|@ts-ignore|@ts-nocheck)\b(.*)$/;

function missingReason(directive: string, rest: string): boolean {
  const text = rest.replace(/\*\/\s*$/, '').trim();
  // eslint: `-- reason` after the rule list; ts: free text after the directive.
  return directive.startsWith('eslint') ? !/(?:^|\s)--\s+\S/.test(text) : text.length === 0;
}

describe('lint suppression comments', () => {
  it('every eslint-disable / @ts-expect-error / @ts-ignore in src, tools and tests states a reason', () => {
    const files = execFileSync('git', ['ls-files', 'src/**/*.ts', 'tools/**/*.ts', 'tests/**/*.ts'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => f !== '' && !ALLOW.has(f));
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const bad: string[] = [];
    for (const f of files) {
      readFileSync(join(ROOT, f), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          const m = DIRECTIVE.exec(line);
          if (m && missingReason(m[1] ?? '', m[2] ?? '')) bad.push(`${f}:${String(i + 1)}: ${line.trim()}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
