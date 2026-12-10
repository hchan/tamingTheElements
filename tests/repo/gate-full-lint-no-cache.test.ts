import { describe, expect, it } from 'vitest';
import { changedLintCommand, fullLintCommand, lintOverride } from '../../tools/ci/gate';

describe('gate full lint', () => {
  it('full-mode lint runs eslint on the whole tree with no cache', () => {
    const argv = fullLintCommand();
    expect(argv).toContain('eslint');
    expect(argv).toContain('.');
    expect(argv.join(' ')).not.toContain('--cache');
  });

  it('lintOverride for --full and --from-push uses the no-cache command and logs it', () => {
    for (const a of [{ full: true }, { fromPush: true }]) {
      const logs: string[] = [];
      const o = lintOverride(a as unknown as Parameters<typeof lintOverride>[0], process.cwd(), (s) => logs.push(s));
      expect(o.lint).toEqual(fullLintCommand());
      expect(logs).toEqual(['gate:commit: lint all (no cache)']);
    }
  });

  it('changed-files lint still uses the content cache', () => {
    const argv = changedLintCommand(['a.ts']);
    expect(argv).toContain('--cache');
    expect(argv).toContain('a.ts');
  });
});
