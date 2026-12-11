import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Static check, no build: the menu entry (index.html -> src/game/app/main.ts) must not reach the sim chunk through
 * static imports. `size:check` finds this only after a build; this runs in gate:fast. Follows `import` and
 * `export ... from` only (not `import()`, not type-only). The sim chunk is the SIM_CHUNK regex in vite.config.ts, plus
 * the eager `src/core/index.ts` barrel (it re-exports sim modules).
 */
import { repoRoot as root } from './helpers/repo-root';
const ALIASES: Record<string, string> = {
  '@core': 'src/core',
  '@game': 'src/game',
  '@ui': 'src/ui',
  '@testing': 'src/testing',
  '@fixtures': 'tests/fixtures',
};
const EXTS = ['', '.ts', '.tsx', '/index.ts'];

const entry = /<script[^>]*src="\/([^"]+)"/.exec(readFileSync(resolve(root, 'index.html'), 'utf8'))?.[1] ?? '';
const simSrc = /const SIM_CHUNK = (\/.+\/);/.exec(readFileSync(resolve(root, 'vite.config.ts'), 'utf8'))?.[1] ?? '';
const SIM_CHUNK = new RegExp(simSrc.slice(1, -1));
const BARREL = resolve(root, 'src/core/index.ts');

const isFile = (p: string): boolean => existsSync(p) && statSync(p).isFile();

function resolveSpec(from: string, spec: string): string | undefined {
  let base: string | undefined;
  if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else {
    const alias = Object.keys(ALIASES).find((a) => spec === a || spec.startsWith(`${a}/`));
    if (alias) base = resolve(root, ALIASES[alias] ?? '', spec.slice(alias.length + 1));
  }
  if (!base) return undefined;
  const bare = base.replace(/\.(js|mjs)$/, '');
  for (const b of [base, bare]) for (const e of EXTS) if (isFile(b + e)) return b + e;
  return undefined;
}

const DECL = /^[ \t]*(import|export)\b([^;'"`]*?)(?:\bfrom\s*)?['"]([^'"]+)['"]/gm;

/** Static `import ... from`, `import 'x'` and `export ... from` specifiers (regex: TypeScript 7 has no JS API). */
function staticImports(file: string): string[] {
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
  const out: string[] = [];
  for (const m of code.matchAll(DECL)) {
    const head = (m[2] ?? '').trim();
    if (m[1] === 'export' && !/\bfrom\s*$/.test(m[0].replace(/['"][^'"]+['"]$/, '').trim())) continue;
    if (/^type\b/.test(head)) continue;
    const named = /^\{([^}]*)\}\s*$/.exec(head)?.[1];
    if (named !== undefined && named.split(',').map((x) => x.trim()).filter(Boolean).every((x) => x.startsWith('type '))) continue;
    out.push(m[3] ?? '');
  }
  return out;
}

const forbidden = (p: string): boolean => p === BARREL || SIM_CHUNK.test(p.replace(root, ''));

/** Breadth-first walk; returns the first import chain that reaches a forbidden module, or undefined. */
function findSimChain(start: string): string[] | undefined {
  const parent = new Map<string, string | undefined>([[start, undefined]]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift() as string;
    if (forbidden(cur)) {
      const chain: string[] = [];
      for (let p: string | undefined = cur; p; p = parent.get(p)) chain.unshift(relative(root, p));
      return chain;
    }
    for (const spec of staticImports(cur)) {
      const next = resolveSpec(cur, spec);
      if (next && !parent.has(next)) {
        parent.set(next, cur);
        queue.push(next);
      }
    }
  }
  return undefined;
}

describe('menu entry static imports', () => {
  it('finds the entry and the sim chunk pattern', () => {
    expect(entry).toBe('src/game/app/main.ts');
    expect(simSrc).not.toBe('');
  });

  it('never statically reaches the sim chunk or the @core barrel', () => {
    const chain = findSimChain(resolve(root, entry));
    expect(chain?.join('\n  -> ')).toBeUndefined();
  });
});
