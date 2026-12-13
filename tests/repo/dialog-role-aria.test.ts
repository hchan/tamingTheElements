import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** Non-test `src/**` TypeScript files tracked by git. */
function sourceFiles(): string[] {
  const out = execFileSync('git', ['ls-files', '--', 'src'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 });
  return out
    .split('\n')
    .filter((f) => f.endsWith('.ts') && !/\.(dom\.)?test\.ts$/.test(f) && !f.endsWith('.d.ts'));
}

const SETS_DIALOG = /['"]role['"]\s*,\s*['"]dialog['"]|role\s*[:=]\s*['"]dialog['"]/;

describe('role="dialog" carries aria-modal and a label', () => {
  const dialogFiles = sourceFiles().filter((f) => SETS_DIALOG.test(readFileSync(join(ROOT, f), 'utf8')));

  it('finds at least two dialog files', () => {
    expect(dialogFiles.length).toBeGreaterThanOrEqual(2);
  });

  for (const f of dialogFiles) {
    it(`${f} sets aria-modal and aria-labelledby or aria-label`, () => {
      const src = readFileSync(join(ROOT, f), 'utf8');
      expect(src, `${f}: missing aria-modal`).toMatch(/aria-modal/);
      expect(src, `${f}: missing aria-labelledby or aria-label`).toMatch(/aria-labelledby|aria-label['"]/);
    });
  }
});
