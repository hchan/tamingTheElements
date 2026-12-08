import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Source comments cite idea files as `ideas/<folder>/<slug>.md`; ideas move between folders, so every cited path must exist. */
import { repoRoot as root } from './helpers/repo-root';
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );

describe('src idea paths', () => {
  it('every ideas/<folder>/<slug>.md path in src/game and src/ui exists', () => {
    const missing: string[] = [];
    for (const file of [...walk(join(root, 'src/game')), ...walk(join(root, 'src/ui'))]) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/ideas\/(?:brainstorm|done|epics|in-progress)\/[A-Za-z0-9_-]+\.md/g)) {
        if (!existsSync(join(root, m[0]))) missing.push(`${file.slice(root.length + 1)}: ${m[0]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
