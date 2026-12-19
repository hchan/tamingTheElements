import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/GPU-ART.md once told readers to export TTE_GPU_HOST / TTE_GPU_KEY, which no code reads.
describe('docs/GPU-ART.md env vars', () => {
  it('every TTE_* name in the doc is read somewhere under tools/', () => {
    const doc = readFileSync(resolve(root, 'docs/GPU-ART.md'), 'utf8');
    const names = [...new Set(doc.match(/\bTTE_[A-Z0-9_]+\b/g) ?? [])];
    const files = execFileSync('git', ['ls-files', 'tools'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n').filter((f) => /\.(ts|mjs|js|sh|py)$/.test(f));
    const code = files.map((f) => readFileSync(resolve(root, f), 'utf8')).join('\n');
    const unread = names.filter((n) => !code.includes(n));
    expect(unread).toEqual([]);
  });
});
