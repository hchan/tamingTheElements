import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import config from '../../vitest.config';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Translates the glob subset used by the vitest projects (`**`, `*`, `{a,b}`) to a RegExp. */
function globToRegExp(glob: string): RegExp {
  let out = '';
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i] as string;
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        out += '(?:.*/)?';
        i += 2;
      } else {
        out += '.*';
        i += 1;
      }
    } else if (c === '*') out += '[^/]*';
    else if (c === '{') {
      braces++;
      out += '(?:';
    } else if (c === '}' && braces > 0) {
      braces--;
      out += ')';
    } else if (c === ',' && braces > 0) out += '|';
    else out += c.replace(/[.+?^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}

function matchesAny(path: string, globs: readonly string[]): boolean {
  return globs.some((g) => globToRegExp(g).test(path));
}

function listTests(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) listTests(p, out);
    else if (e.name.endsWith('.test.ts')) out.push(relative(ROOT, p).split('\\').join('/'));
  }
  return out;
}

interface ProjectTest {
  include?: string[];
  exclude?: string[];
}

/** Every vitest project include/exclude, read from vitest.config.ts. */
function projectGlobs(): ProjectTest[] {
  const projects = (config as { test?: { projects?: { test?: ProjectTest }[] } }).test?.projects ?? [];
  return projects.map((p) => p.test ?? {});
}

describe('vitest projects cover every test file', () => {
  it('matcher handles the glob subset', () => {
    expect(matchesAny('tests/sim/a.test.ts', ['tests/{repo,lint}/**/*.test.ts'])).toBe(false);
    expect(matchesAny('tests/repo/a/b.test.ts', ['tests/{repo,lint}/**/*.test.ts'])).toBe(true);
    expect(matchesAny('src/a.test.ts', ['src/**/*.test.ts'])).toBe(true);
  });

  it('no tests/**/*.test.ts or src/**/*.test.ts is matched by no project include', () => {
    const projects = projectGlobs();
    expect(projects.length).toBeGreaterThan(0);
    // The oracle project swaps its include when .oracle/ is absent; judge it by the full pattern so the result is stable.
    const oracleAll = ['tests/oracle/**/*.test.ts'];
    const orphans = [...listTests(join(ROOT, 'tests')), ...listTests(join(ROOT, 'src'))].filter((f) => {
      if (matchesAny(f, oracleAll)) return false;
      return !projects.some((p) => matchesAny(f, p.include ?? []) && !matchesAny(f, p.exclude ?? []));
    });
    expect(orphans, `test files that no vitest project includes (they never run): ${orphans.join(', ')}`).toEqual([]);
  });
});
