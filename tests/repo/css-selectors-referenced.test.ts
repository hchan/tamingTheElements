import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';
import { extractSelectorNames, sourceTokens } from './css-selectors';

const ROOT = resolve(import.meta.dirname, '../..');

/** Class names built at runtime as `<prefix>${...}` in src (no literal token exists). */
const RUNTIME_PREFIXES = ['el-', 'element-', 'preview-', 'chat-', 'testerBench-', 'montage-step-', 'scSlot-', 'sc-'];

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return tsFiles(p);
    return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

function cssSelectors(): Set<string> {
  const dir = join(ROOT, 'src/ui/styles');
  const css = [
    readMainCss(),
    ...readdirSync(dir)
      .filter((f) => f.endsWith('.css') && f !== 'main.css')
      .map((f) => readFileSync(join(dir, f), 'utf8')),
    // Lazily loaded stylesheets served from public/ (not bundled with main.css).
    ...['menu-showcase.css', 'tour-select.css'].map((f) =>
      readFileSync(join(ROOT, 'public/assets/css', f), 'utf8'),
    ),
  ];
  return css.reduce((all, c) => new Set([...all, ...extractSelectorNames(c)]), new Set<string>());
}

describe('css selectors are referenced', () => {
  it('extractSelectorNames finds classes and ids and skips noise', () => {
    const css = `/* .commented #gone */
      @media (min-width: 0.5em) { .a:hover, #b > .c-d[data-x=".no"] { color: #fff; margin: .5em; background: url(x.png#frag); } }
      .e { transition: 0.5s; } .f { .g & { color: #abcdef } }`;
    expect([...extractSelectorNames(css)].sort()).toEqual(['#b', '.a', '.c-d', '.e', '.f', '.g']);
  });

  it('every .class and #id in the stylesheets appears in src/**/*.ts or index.html', () => {
    const files = [...tsFiles(join(ROOT, 'src')), join(ROOT, 'index.html')];
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const sources = files
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const tokens = sourceTokens(sources);
    const dead = [...cssSelectors()]
      .filter(
        (sel) =>
          !tokens.has(sel.slice(1)) && !RUNTIME_PREFIXES.some((p) => sel.slice(1).startsWith(p)),
      )
      .sort();
    expect(dead).toEqual([]);
  });
});
