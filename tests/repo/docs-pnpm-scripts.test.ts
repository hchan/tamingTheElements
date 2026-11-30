import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Docs cite `pnpm <script>`; renaming a package.json script must not leave stale references. */
const root = resolve(import.meta.dirname, '../..');
const BUILTINS = new Set(['exec', 'install', 'add', 'run', 'dlx', 'test', 'version', 'in', 'i', 'pack', 'audit', 'is', 'pinned']);
const walk = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [],
      )
    : [];

describe('docs pnpm script names', () => {
  it('every `pnpm <name>` in the docs is a package.json script or a pnpm builtin', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const scripts = new Set(Object.keys(pkg.scripts));
    const files = [
      join(root, 'README.md'),
      join(root, 'CLAUDE.md'),
      ...walk(join(root, 'docs')),
      ...walk(join(root, '.claude/rules')),
    ];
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
    expect(stale).toEqual([]);
  });
});
