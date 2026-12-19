import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

/** README claims not already pinned by docs-pnpm-scripts / links tests: the Scripts table rows and the player-facing "The game" section. */
const readme = readFileSync(join(root, 'README.md'), 'utf8');

describe('README command claims', () => {
  it('every Scripts table row names a package.json script', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const missing: string[] = [];
    let rows = 0;
    for (const m of readme.matchAll(/^\| ((?:`[^`|]+`(?: \/ )?)+) \|/gm)) {
      for (const n of (m[1] ?? '').match(/`[^`]+`/g) ?? []) {
        const name = n.slice(1, -1);
        if (!/^[a-z][\w:-]*$/.test(name)) continue;
        rows++;
        if (!(name in pkg.scripts)) missing.push(name);
      }
    }
    expect(rows).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });

  it('the player-facing "The game" section avoids Classic, Arcade and Capture', () => {
    const section = /## The game\n([\s\S]*?)\n## /.exec(readme)?.[1] ?? '';
    expect(section.length).toBeGreaterThan(200);
    expect(section).not.toMatch(/\b(Classic|Arcade|Capture)\b/);
  });
});
