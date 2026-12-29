import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { existsInRepo } from './helpers/repo-files';
import { repoRoot } from './helpers/repo-root';

const doc = readFileSync('docs/legacy/INVENTORY.md', 'utf8');
const firstTable = doc.split('## Other legacy files')[0] ?? '';
const rows = firstTable.split('\n').filter((l) => /^\| `[^`]+\.js` \|/.test(l));

describe('docs/legacy/INVENTORY.md claims', () => {
  it('heading says 24 scripts and the table lists 24 distinct .js files', () => {
    expect(doc).toContain('## `src/*.js` (24 scripts)');
    const names = rows.map((r) => /^\| `([^`]+)`/.exec(r)?.[1]);
    expect(rows).toHaveLength(24);
    expect(new Set(names).size).toBe(24);
  });

  it('single-file new homes under src/ that the doc names exist', () => {
    const homes = [
      'src/game/input/key-map.ts',
      'src/core/data/settings.ts',
      'src/game/assets/manifest.generated.json',
      'src/core/sim/systems/rest.ts',
      'src/core/sim/systems/swap.ts',
      'src/core/data/characters.ts',
      'src/game/scenes/Arena.ts',
      'src/ui/screens/results.ts',
      'src/ui/screens/portal-fx.ts',
      'src/ui/screens/game-master.ts',
      'src/ui/screens/garrison.ts',
      'src/ui/screens/settings.ts',
      'src/ui/router.ts',
      'src/ui/styles/main.css',
      'public/favicon.png',
    ];
    for (const h of homes) {
      // The doc writes some homes relative to src/ or src/core/.
      const named = [h, h.replace(/^src\//, ''), h.replace(/^src\/core\//, '')].some((v) => doc.includes(v));
      expect(named, h).toBe(true);
      expect(existsSync(h), h).toBe(true);
    }
  });

  it('relative rules/ and systems/ homes resolve under src/core', () => {
    // Doc: "Bare paths such as rules/describe.ts are relative to src/core/".
    for (const f of ['describe', 'progression', 'garrison', 'opponents', 'objectives', 'results', 'damage']) {
      expect(existsSync(`src/core/rules/${f}.ts`), f).toBe(true);
    }
    expect(doc).toContain('rules/{progression,objectives,garrison,opponents}.ts');
    expect(existsSync('src/core/sim/systems/projectile.ts')).toBe(true);
    expect(existsSync('src/core/sim/systems/movement.ts')).toBe(true);
    expect(existsSync('src/core/rng')).toBe(true);
    expect(doc).toContain('src/core/data/abilities-{a,b}.ts');
    expect(existsSync('src/core/data/abilities-a.ts')).toBe(true);
    expect(existsSync('src/core/data/abilities-b.ts')).toBe(true);
  });

  it('legacy retirement claims: war/ is gone, linked docs exist', () => {
    expect(existsInRepo(repoRoot, 'war')).toBe(false);
    for (const f of ['ARCHIVE.md', 'KNOWN-BUGS.md', 'home.md', 'TODO-legacy.md']) {
      expect(existsSync(`docs/legacy/${f}`), f).toBe(true);
    }
    expect(doc).toContain('legacy-crafty-1.0');
    expect(existsSync('tools/assets')).toBe(true);
  });

  it('drift: art/ and public/assets/{atlases,backgrounds} named as new homes are not in the tree', () => {
    // Current code truth: the doc calls these destinations ("some are still plans").
    // Sprites live under public/assets/img, sounds under public/assets/audio.
    expect(existsSync('public/assets/audio')).toBe(true);
    expect(existsSync('public/assets/img')).toBe(true);
    expect(existsInRepo(repoRoot, 'public/assets/atlases')).toBe(false);
    expect(existsInRepo(repoRoot, 'public/assets/backgrounds')).toBe(false);
    expect(existsInRepo(repoRoot, 'art/png')).toBe(false);
  });
});
