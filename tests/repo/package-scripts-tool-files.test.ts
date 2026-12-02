import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A moved or renamed tool must fail a test, not the package.json script at runtime. */
const root = resolve(import.meta.dirname, '../..');

/** Paths under tools/ or scripts/ used in a script command (stops at whitespace, quotes, shell operators). */
function toolPaths(command: string): string[] {
  const out: string[] = [];
  for (const m of command.matchAll(/(?:^|[\s"'=(])((?:tools|scripts)\/[^\s"'&;|)<>]+)/g)) out.push(m[1] ?? '');
  return out;
}

/** `name: path` for every referenced path that `exists` rejects. */
function missingToolFiles(scripts: Record<string, string>, exists: (p: string) => boolean): string[] {
  const bad: string[] = [];
  for (const [name, cmd] of Object.entries(scripts)) {
    for (const p of toolPaths(cmd)) if (!exists(p)) bad.push(`${name}: ${p}`);
  }
  return bad;
}

describe('package.json script tool files', () => {
  it('every tools/ or scripts/ path in a script exists', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(missingToolFiles(pkg.scripts, (p) => existsSync(join(root, p)))).toEqual([]);
  });

  it('the helper flags a missing path', () => {
    const scripts = { ok: 'tsx tools/ci/a.ts --x', gone: 'sh tools/ci/b.sh && node scripts/z.mjs' };
    const have = new Set(['tools/ci/a.ts', 'scripts/z.mjs']);
    expect(missingToolFiles(scripts, (p) => have.has(p))).toEqual(['gone: tools/ci/b.sh']);
  });
});
