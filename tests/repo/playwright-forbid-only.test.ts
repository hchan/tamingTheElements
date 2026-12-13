import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const configs = execFileSync('git', ['ls-files', '*playwright*.config.*'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter(Boolean);

describe('playwright configs forbid test.only', () => {
  it('finds the playwright configs', () => {
    expect(configs).toContain('playwright.config.ts');
  });
  for (const file of configs) {
    it(`${file} sets forbidOnly: true`, () => {
      const src = readFileSync(new URL(file, root), 'utf8');
      expect(src, `${file} must set forbidOnly: true`).toMatch(/^\s*forbidOnly:\s*true\b/m);
    });
  }
});
