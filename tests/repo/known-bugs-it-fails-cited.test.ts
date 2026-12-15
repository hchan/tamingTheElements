import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const doc = readFileSync(resolve(root, 'docs/legacy/KNOWN-BUGS.md'), 'utf8');

describe('KNOWN-BUGS.md cites every it.fails file', () => {
  it('names each src/core file containing it.fails( by path', () => {
    const out = execFileSync('git', ['grep', '-l', 'it\\.fails(', '--', 'src/core'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30_000,
    });
    const files = out.split('\n').filter(Boolean);
    expect(files.length).toBeGreaterThan(0);
    const missing = files.filter((f) => !doc.includes(f));
    expect(missing).toEqual([]);
  });
});
