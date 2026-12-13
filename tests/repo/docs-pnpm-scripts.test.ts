import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Docs cite `pnpm <script>`; renaming a package.json script must not leave stale references. Tool READMEs (every tracked README*.md under tools) are in scope. */
import { repoRoot as root } from './helpers/repo-root';
const BUILTINS = new Set(['exec', 'install', 'add', 'run', 'dlx', 'test', 'version', 'in', 'i', 'pack', 'audit', 'is', 'pinned']);
import { walkFiles } from './helpers/walk-files';

describe('docs pnpm script names', () => {
  it('every `pnpm <name>` in the docs is a package.json script or a pnpm builtin', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const scripts = new Set(Object.keys(pkg.scripts));
    const toolReadmes = execFileSync('git', ['ls-files', 'tools'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
      .split('\n')
      .filter((f) => /(^|\/)README[^/]*\.md$/.test(f) && !f.includes('node_modules'))
      .map((f) => join(root, f));
    const files = [
      join(root, 'README.md'),
      join(root, 'CLAUDE.md'),
      ...walkFiles(join(root, 'docs'), '.md'),
      ...walkFiles(join(root, '.claude/rules'), '.md'),
      ...walkFiles(join(root, '.claude/skills'), '.md'),
      ...toolReadmes,
    ];
    expect(walkFiles(join(root, 'docs'), '.md').length).toBeGreaterThan(10);
    expect(walkFiles(join(root, '.claude/rules'), '.md').length).toBeGreaterThan(2);
    expect(walkFiles(join(root, '.claude/skills'), '.md').length).toBeGreaterThan(2);
    const stale: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\bpnpm (?:-s )?([a-z][a-z0-9-]*(?::[a-z0-9-]+)*)((?:\|[a-z][a-z0-9-]*)*)(:\*)?/g)) {
        const name = m[1] ?? '';
        if (BUILTINS.has(name) || m[3]) continue; // `pnpm gpu:*` is a family wildcard
        // `gpu:submit|status|list` shorthand: expand the tail onto the prefix before the colon.
        const names = [name];
        const prefix = name.includes(':') ? name.slice(0, name.indexOf(':') + 1) : '';
        for (const alt of (m[2] ?? '').split('|').filter(Boolean)) names.push(prefix + alt);
        for (const n of names) {
          if (!scripts.has(n)) stale.push(`${file.slice(root.length + 1)}: pnpm ${n}`);
        }
      }
    }
    // `pnpm run <name>`: the main pattern skips the builtin `run`, so check its argument here.
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\bpnpm (?:-s )?run (?:-s )?([a-z][a-z0-9-]*(?::[a-z0-9-]+)*)(:\*)?/g)) {
        const name = m[1] ?? '';
        if (m[2] || scripts.has(name)) continue;
        stale.push(`${file.slice(root.length + 1)}: pnpm run ${name}`);
      }
    }
    expect(stale).toEqual([]);
  });
});
