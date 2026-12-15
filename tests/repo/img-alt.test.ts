import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

const IMG_MAKERS = /\bel\(\s*['"]img['"]|createElement\(\s*['"]img['"]/g;
const ALT_SETTERS = /\.alt\s*=|setAttribute\(\s*['"]alt['"]/g;

/** Files whose count of created <img> elements exceeds their count of alt assignments. */
export function imgsMissingAlt(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([, src]) => (src.match(IMG_MAKERS)?.length ?? 0) > (src.match(ALT_SETTERS)?.length ?? 0))
    .map(([f]) => f);
}

describe('every created <img> sets alt', () => {
  it('src UI and app code gives each img an alt', () => {
    const files: Record<string, string> = {};
    for (const dir of ['src/ui', 'src/game/app']) {
      for (const f of walkFiles(join(repoRoot, dir), '.ts')) {
        if (/\.test\.ts$/.test(f)) continue;
        files[relative(repoRoot, f)] = readFileSync(f, 'utf8');
      }
    }
    expect(Object.keys(files).length).toBeGreaterThan(0);
    expect(imgsMissingAlt(files)).toEqual([]);
  });

  it('matcher flags an img created without alt and accepts one with alt', () => {
    expect(imgsMissingAlt({ 'a.ts': "const i = el('img');\ni.src = 'x';" })).toEqual(['a.ts']);
    expect(imgsMissingAlt({ 'b.ts': "const i = document.createElement('img');" })).toEqual(['b.ts']);
    expect(imgsMissingAlt({ 'c.ts': "const i = el('img');\ni.alt = '';" })).toEqual([]);
    expect(imgsMissingAlt({ 'd.ts': "const i = el('img');\ni.setAttribute('alt', '');" })).toEqual([]);
    expect(imgsMissingAlt({ 'e.ts': "el('img'); el('img'); a.alt = '';" })).toEqual(['e.ts']);
  });
});
