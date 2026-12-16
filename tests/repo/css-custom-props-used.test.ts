import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../../src');

function walk(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, ext, out);
    else if (ext.test(e.name) && !/\.test\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Custom properties declared (`--x:`) in css but neither read by `var(--x` in css nor named in ts. */
export function unusedCustomProps(css: string, ts: string): string[] {
  const declared = new Set([...css.matchAll(/(?:^|[;{\s])(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1] ?? ''));
  return [...declared].filter((n) => !new RegExp(`var\\(\\s*${n}(?![a-z0-9-])`, 'i').test(css) && !ts.includes(n)).sort();
}

describe('css custom properties', () => {
  it('detector flags an unused declaration and accepts css or ts readers', () => {
    expect(unusedCustomProps(':root { --a: 1; --b: 2; --c: 3; } p { color: var(--a); }', "el.style.setProperty('--c', '1')")).toEqual(['--b']);
  });

  it('reads every custom property declared in src css', () => {
    const css = walk(SRC, /\.css$/).map((f) => readFileSync(f, 'utf8')).join('\n');
    const ts = walk(SRC, /\.ts$/).map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(unusedCustomProps(css, ts), 'remove the declaration or read it with var(--name)').toEqual([]);
  });
});
