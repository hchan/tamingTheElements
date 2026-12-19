import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('ADR-0018 claims (1218cj)', () => {
  it('tools/ has no *.test.ts files', () => {
    const out = execFileSync('git', ['ls-files', 'tools'], { cwd: root, encoding: 'utf8', timeout: 20000 });
    expect(out.split('\n').filter((l) => l.endsWith('.test.ts'))).toEqual([]);
  });

  it('vitest.config.ts collects tests/repo', () => {
    expect(readFileSync(join(root, 'vitest.config.ts'), 'utf8')).toContain('tests/{repo');
  });

  it('the ADR says tools unit tests live in tests/repo and stays accepted', () => {
    const adr = readFileSync(join(root, 'docs/adr/0018-colocated-unit-tests.md'), 'utf8');
    expect(adr).toContain('tests/repo');
    expect(adr).toContain('Status: accepted');
  });
});
