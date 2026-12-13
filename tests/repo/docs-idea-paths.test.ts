import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Docs cite idea files as `ideas/<folder>/<slug>.md`; ideas move between folders, so every cited path must exist. */
import { repoRoot as root } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

describe('docs idea paths', () => {
  it('every backtick ideas/<folder>/<slug>.md path in docs/**/*.md exists', () => {
    const missing: string[] = [];
    const files = walkFiles(join(root, 'docs'), '.md');
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/`(ideas\/[a-z-]+\/[A-Za-z0-9._-]+\.md)`/g)) {
        const path = m[1] ?? '';
        if (!existsSync(join(root, path))) missing.push(`${file.slice(root.length + 1)}: ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
