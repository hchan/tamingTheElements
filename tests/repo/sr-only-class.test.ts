import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';
import { readMainCss } from './css-source';

// The visually-hidden helper is the class `srOnly` (src/ui/styles/main/01-base.css). A slip such as 'sr-only' or 'sr_only'
// in a class string would silently show nothing hidden, so the scan below requires every spelling to be exactly `srOnly`.
const files = execFileSync('git', ['ls-files', 'src/ui', 'src/game'], {
  cwd: root,
  encoding: 'utf8', timeout: 30_000,
})
  .split('\n')
  .filter((f) => f.endsWith('.ts') && !/\.test\.ts$/.test(f));

const SPELLING = /sr[-_ ]?only/gi;

describe('srOnly class', () => {
  it('main.css defines .srOnly as a visually-hidden rule', () => {
    const css = readMainCss();
    const m = /\.srOnly\s*\{([^}]*)\}/.exec(css);
    expect(m, '.srOnly rule missing').not.toBeNull();
    const body = m?.[1] ?? '';
    expect(body).toMatch(/position:\s*absolute/);
    expect(body).toMatch(/width:\s*1px/);
    expect(body).toMatch(/overflow:\s*hidden/);
    expect(body).toMatch(/clip:/);
  });

  it('every sr-only spelling in src/ui and src/game is exactly srOnly', () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = readFileSync(resolve(root, f), 'utf8');
      for (const hit of src.match(SPELLING) ?? []) if (hit !== 'srOnly') bad.push(`${f}: ${hit}`);
    }
    expect(bad).toEqual([]);
  });

  it('the scan finds real uses (not vacuous)', () => {
    let uses = 0;
    for (const f of files)
      uses += (readFileSync(resolve(root, f), 'utf8').match(/\bsrOnly\b/g) ?? []).length;
    expect(uses).toBeGreaterThanOrEqual(10);
  });
});
