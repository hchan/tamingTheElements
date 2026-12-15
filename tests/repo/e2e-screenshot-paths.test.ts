import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Headless screenshot specs must not write into tracked folders (idea headless-screenshot-followups): a `screenshot({ path })`
 * with a literal string path may only target `.scratch/` (gitignored); everything else goes through SHOT_DIR or
 * `info.outputPath(...)`.
 */

const ROOT = join(__dirname, '..', 'e2e');
const LITERAL = /screenshot\(\s*\{[^}]*?\bpath:\s*(['"`])([^'"`$]*)\1/g;

export function badLiteralPaths(source: string): string[] {
  const bad: string[] = [];
  for (const m of source.matchAll(LITERAL)) {
    const p = m[2] ?? '';
    if (!p.startsWith('.scratch/')) bad.push(p);
  }
  return bad;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
}

describe('e2e screenshot paths', () => {
  it('flags literal paths outside .scratch/', () => {
    expect(badLiteralPaths("await page.screenshot({ path: 'docs/x.png' });")).toEqual(['docs/x.png']);
    expect(badLiteralPaths("await page.screenshot({ path: '.scratch/x.png' });")).toEqual([]);
    expect(badLiteralPaths('await page.screenshot({ path: `${dir}/x.png` });')).toEqual([]);
  });

  it('no spec writes a literal screenshot path outside .scratch/', () => {
    const offenders = files(ROOT).flatMap((f) => badLiteralPaths(readFileSync(f, 'utf8')).map((p) => `${relative(ROOT, f)}: ${p}`));
    expect(offenders, 'literal screenshot paths must start with .scratch/ (gitignored). Fix: use the SHOT_DIR export from tests/e2e/support/facing-shots.ts or testInfo.outputPath(...) instead of a path inside a tracked folder').toEqual([]);
  });
});
