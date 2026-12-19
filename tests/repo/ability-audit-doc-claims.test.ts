import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';
import { ARCADE_RACE_NUMBERS } from '../../src/core/sim/arcade-numbers';

// Claims in docs/ABILITY-AUDIT.md that tests/repo/ability-audit.test.ts does not pin: hero stat rows, the per-race
// Arcade numbers paragraph, the pnpm commands and the repo paths and idea files it cites.
const raw = readFileSync('docs/ABILITY-AUDIT.md', 'utf8');
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('docs/ABILITY-AUDIT.md claims', () => {
  const heroRows = [...raw.matchAll(/^\| ([A-Z][A-Za-z ]+) \((\w+), (\d+), ([\d.]+)\) \|/gm)];

  it('has hero stat rows', () => {
    expect(heroRows.length).toBeGreaterThan(10);
  });

  it.each(heroRows.map((m) => [m[1] ?? '', m] as const))('hero row "%s" matches characters.ts', (name, m) => {
    const c = CHARACTERS.find((x) => String(x.id) === name.toLowerCase().replace(/ /g, '-'));
    expect(c, name).toBeDefined();
    expect(m[2]).toBe(c?.element);
    expect(Number(m[3])).toBe(c?.maxHealth);
    expect(Number(m[4])).toBe(c?.speed);
  });

  const para = raw.split('\n').find((l) => l.startsWith('Arcade per-race numbers')) ?? '';

  it('per-race numbers paragraph lists every pair and effective life from ARCADE_RACE_NUMBERS', () => {
    const pairs = [...para.matchAll(/\b([a-z]+) (\d+)\/(\d+)/g)];
    expect(pairs.length).toBe(12);
    for (const [, slug = '', hp, dmg] of pairs) {
      expect(ARCADE_RACE_NUMBERS[slug], slug).toEqual([Number(hp), Number(dmg)]);
    }
    for (const [, name = '', hp] of para.matchAll(/\b(Curomo|Pax|Rokcore|Sindarosa) (\d+) HP/g)) {
      const c = CHARACTERS.find((x) => String(x.id) === name.toLowerCase());
      const row = ARCADE_RACE_NUMBERS[name.toLowerCase()];
      expect(Math.round(((c?.maxHealth ?? 0) * (row?.[0] ?? 0)) / 1000), name).toBe(Number(hp));
    }
  });

  it('every pnpm command it cites is a package script', () => {
    const cited = new Set([...raw.matchAll(/pnpm ([a-z][a-z:-]*)/g)].map((m) => m[1] ?? ''));
    expect(cited.size).toBeGreaterThan(2);
    for (const s of cited) expect(pkg.scripts[s], s).toBeDefined();
  });

  it('every repo path and idea file it cites exists', () => {
    const paths = [...raw.matchAll(/`((?:src|tests|tools)\/[^`]+)`/g)].map((m) => m[1] ?? '');
    const ideas = [...raw.matchAll(/ideas\/(?:done|in-progress)\/[a-z0-9-]+\.md/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(3);
    for (const p of [...paths, ...ideas]) expect(existsSync(p), p).toBe(true);
  });
});
