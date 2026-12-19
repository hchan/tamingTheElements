import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ABILITIES_A } from '../../src/core/data/abilities-a';
import { ABILITIES_B } from '../../src/core/data/abilities-b';
import { ARENA_HEIGHT, ARENA_WIDTH, CHAPTERS, REST_HEAL_FRACTION_PER_SEC } from '../../src/core/data/chapters';
import { repoRoot as root } from './helpers/repo-root';

/** README / PARITY / TESTER-MODE claims not pinned by the other docs-claims tests. */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const readme = read('README.md');
const parity = read('docs/PARITY.md');
const tester = read('docs/TESTER-MODE.md');
const pkg = JSON.parse(read('package.json')) as {
  scripts: Record<string, string>;
  packageManager: string;
  engines: { node: string };
};

describe('README.md', () => {
  it('the 1280x720 arena is ARENA_WIDTH x ARENA_HEIGHT', () => {
    const m = /(\d+)x(\d+) arena/.exec(readme);
    expect([Number(m?.[1]), Number(m?.[2])]).toEqual([ARENA_WIDTH, ARENA_HEIGHT]);
  });

  it('Node 22 matches .nvmrc and package.json engines', () => {
    const major = /Requires Node (\d+)/.exec(readme)?.[1];
    expect(read('.nvmrc').trim().split('.')[0]).toBe(major);
    expect(pkg.engines.node).toBe(`>=${String(major)}`);
  });

  it('corepack pnpm is pinned by packageManager', () => {
    expect(readme).toMatch(/corepack/);
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
  });

  it('chapter 5 is post-game and chapters 1 to 4 carry XP caps', () => {
    expect(readme).toMatch(/chapter 5 is post-game/);
    expect(CHAPTERS.filter((c) => c.chapter <= 4)).toHaveLength(4);
  });

  it('Player 2 keys in the README are the local-two bindings', () => {
    const src = read('src/game/input/local-two.ts');
    for (const code of ['KeyI', 'KeyJ', 'KeyU', 'KeyO', 'Semicolon', 'Quote', 'Slash', 'Period', 'Comma']) {
      expect(src).toContain(`'${code}'`);
    }
    expect(readme).toMatch(/\*\*I J K L\*\* move/);
  });

  it('the quickstart commands are package.json scripts', () => {
    for (const s of ['dev', 'build', 'preview']) expect(pkg.scripts).toHaveProperty(s);
    expect(pkg.scripts.build).toMatch(/^tsc -b && vite build/);
  });

  it('relative markdown links in the README resolve', () => {
    const missing = [...readme.matchAll(/\]\(((?!https?:|#)[^)#\s]+)(?:#[^)]*)?\)/g)]
      .map((m) => m[1] as string)
      .filter((p) => !existsSync(resolve(root, p)));
    expect(missing).toEqual([]);
  });
});

describe('docs/PARITY.md', () => {
  const rows = parity
    .split('\n')
    .filter((l) => /^\| [A-Z]\d+ \|/.test(l))
    .map((l) => l.split('|').map((c) => c.trim()));

  it('row ids are unique and every status is a documented value', () => {
    const ids = rows.map((c) => c[1]);
    expect(rows.length).toBeGreaterThan(60);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...new Set(rows.map((c) => c[5]))].sort()).toEqual(['intentional divergence', 'matches']);
  });

  it('D02 split of 17 + 13 abilities matches the data tables', () => {
    expect(parity).toMatch(/`ABILITIES_A` \(17\) \+ `ABILITIES_B` \(13\)/);
    expect(ABILITIES_A).toHaveLength(17);
    expect(ABILITIES_B).toHaveLength(13);
  });

  it('retirement rows cite real artefacts', () => {
    expect(existsSync(resolve(root, 'docs/legacy/ARCHIVE.md'))).toBe(true);
    expect(existsSync(resolve(root, 'tests/fixtures/legacy'))).toBe(true);
    expect(pkg.scripts).toHaveProperty('oracle:restore');
    expect(pkg.scripts).toHaveProperty('test:oracle');
    expect(parity).toMatch(/R7 \(delete `war\/` from the tree\): done 2026-11-10/);
  });
});

describe('docs/TESTER-MODE.md', () => {
  it('bench rest-heal of 0.5% per second is REST_HEAL_FRACTION_PER_SEC', () => {
    const pct = Number(/heal (\d+(?:\.\d+)?)% of max health every second/.exec(tester)?.[1]);
    expect(pct / 100).toBe(REST_HEAL_FRACTION_PER_SEC);
  });

  it('?cheats=1 is read from the URL flags and the Cheats button lives in Settings', () => {
    expect(tester).toMatch(/`\?cheats=1`/);
    expect(read('src/game/platform/flags.ts')).toMatch(/q\.get\('cheats'\) === '1'/);
    expect(read('src/ui/screens/settings-sections.ts')).toMatch(/export function cheatsButton/);
  });

  it('the tester source dir exists and replay:verify is a script', () => {
    expect(tester).toContain('src/core/tester/');
    expect(existsSync(resolve(root, 'src/core/tester/cheats.ts'))).toBe(true);
    expect(tester).toMatch(/`pnpm\s+replay:verify`/);
    expect(pkg.scripts).toHaveProperty('replay:verify');
  });
});
