import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/ARCHITECTURE.md');

/** Backticked repo paths in ARCHITECTURE.md; globs, alternations and calls are skipped. */
function docPaths(): string[] {
  const out = new Set<string>();
  for (const m of doc.matchAll(/`((?:src|tests|tools|docs)\/[^`\s|*()]+\.[a-z]+|src\/[^`\s|*()]+\/)`/g)) out.add(m[1] as string);
  return [...out];
}

describe('ARCHITECTURE.md claims', () => {
  it('names every dependency-cruiser rule it lists, and each exists in the config', () => {
    const sentence = /Enforced by \[\.dependency-cruiser\.cjs\]\([^)]*\) \(rules ([^)]+)\)/.exec(doc);
    expect(sentence, 'rule list sentence').not.toBeNull();
    const listed = (sentence as RegExpExecArray)[1] ?? '';
    const rules = (listed.match(/`([a-z-]+)`/g) ?? []).map((r) => r.replaceAll('`', ''));
    expect(rules.length).toBeGreaterThanOrEqual(10);
    const cfg = read('.dependency-cruiser.cjs');
    for (const r of rules) expect(cfg, `rule ${r}`).toContain(`name: '${r}'`);
  });

  it('every backticked src, tests, tools or docs path exists', () => {
    const missing = docPaths().filter((p) => !existsSync(resolve(root, p)));
    expect(missing).toEqual([]);
  });

  it('the three core entries and the lazy prefetch in main.ts exist as described', () => {
    for (const f of ['index', 'menu-index', 'lazy-index']) expect(existsSync(resolve(root, `src/core/${f}.ts`))).toBe(true);
    expect(read('src/game/app/main.ts')).toContain("import('@core/lazy-index')");
  });

  it('the vite chunk claims hold: core and sim chunks, and the sim directories listed', () => {
    const vite = read('vite.config.ts');
    expect(vite).toContain("name: 'core'");
    expect(vite).toContain("name: 'sim'");
    expect(vite).toContain('core\\/(sim|agents|replay|net)');
  });

  it('layering: core purity, ui limited to platform, platform a leaf, game-layering exempts app', () => {
    const cfg = read('.dependency-cruiser.cjs');
    expect(cfg).toContain("from: { path: '^src/core/' }");
    expect(cfg).toContain('^src/game/(?!platform/)');
    expect(cfg).toContain("from: { path: '^src/game/platform/' }");
    expect(cfg).toContain("pathNot: '^src/game/app/'");
    expect(doc).toContain('`src/game/app/`, which may import ui');
  });

  it('the Transport adapter and fake link directories it names exist', () => {
    expect(existsSync(resolve(root, 'src/game/net/ws'))).toBe(true);
    expect(existsSync(resolve(root, 'src/testing/net'))).toBe(true);
    expect(existsSync(resolve(root, 'src/core/net'))).toBe(true);
  });
});
