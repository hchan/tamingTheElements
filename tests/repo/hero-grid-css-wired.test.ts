import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(resolve(root, 'src'));
const css = files.filter((f) => f.endsWith('.css') && f.includes('/ui/styles/'));
const ts = files.filter((f) => f.endsWith('.ts') && !/\.test\.ts$/.test(f));
const tsText = ts.map((f) => readFileSync(f, 'utf8')).join('\n');

describe('hero-grid CSS classes stay wired to TS (heroFlag-dead-css)', () => {
  it('no CSS under src/ui/styles styles .heroFlag (no TS ever creates it)', () => {
    const hits = css.filter((f) => /\.heroFlag\b/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
    expect(tsText).not.toContain('heroFlag');
  });
  it('the hero-grid classes that remain styled are created or toggled in non-test TS', () => {
    for (const cls of ['heroGrid', 'heroTile', 'heroTileName', 'heroTileDone', 'heroGroup', 'heroKey']) {
      expect(tsText, cls).toContain(cls);
    }
  });
});
