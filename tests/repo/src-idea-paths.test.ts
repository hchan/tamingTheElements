import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Source comments cite idea files as `ideas/<folder>/<slug>.md`; ideas move between folders, so every cited path must exist. */
import { repoRoot as root } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

describe('src idea paths', () => {
  it('every ideas/<folder>/<slug>.md path anywhere in src (core, game, ui) exists', () => {
    const missing: string[] = [];
    const files = walkFiles(join(root, 'src'), '.ts');
    expect(files.length).toBeGreaterThan(200);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/ideas\/(?:brainstorm|done|epics|in-progress)\/[A-Za-z0-9_-]+\.md/g)) {
        if (!existsSync(join(root, m[0]))) missing.push(`${file.slice(root.length + 1)}: ${m[0]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
