import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// src/game reaches src/ui through the `@ui/...` alias, never a relative `../ui/...` path.
const RELATIVE_UI = /from\s+'(?:\.\.\/)+ui\//;

const files = execFileSync('git', ['ls-files', 'src/game'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.tsx?$/.test(f));

describe('src/game imports src/ui via the alias', () => {
  it('scans some files', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('has no relative ../ui/ import', () => {
    const bad: string[] = [];
    for (const f of files) {
      readFileSync(resolve(root, f), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (RELATIVE_UI.test(line)) bad.push(`${f}:${String(i + 1)}: ${line.trim()}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
