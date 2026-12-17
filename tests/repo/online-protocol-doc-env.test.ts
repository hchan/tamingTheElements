import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/ONLINE-PROTOCOL.md once cited VITE_SIGNAL_URL, which nothing under src/ reads.
describe('docs/ONLINE-PROTOCOL.md build values', () => {
  it('every VITE_* name in the doc appears under src/', () => {
    const doc = readFileSync(resolve(root, 'docs/ONLINE-PROTOCOL.md'), 'utf8');
    const names = [...new Set(doc.match(/\bVITE_[A-Z0-9_]+\b/g) ?? [])];
    const files = execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n').filter((f) => /\.(ts|tsx)$/.test(f));
    const code = files.map((f) => readFileSync(resolve(root, f), 'utf8')).join('\n');
    expect(names.filter((n) => !code.includes(n))).toEqual([]);
  });
});
