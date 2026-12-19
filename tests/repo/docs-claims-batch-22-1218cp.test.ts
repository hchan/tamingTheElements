import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_ARENA_WIDTH,
  ARCADE_P1_START_X,
  ARCADE_P2_START_X,
  COMBO_STUN_CAP_TICKS,
  JUGGLE_STUN_STEP,
  STUN_IMMUNE_TICKS,
  SUPER_COMBO_STUN_CAP_TICKS,
} from '../../src/core/data/arcade';

// Batch 22: numbers and script names that docs/DETERMINISM.md and docs/TESTING.md state, pinned to the code.
const read = (p: string): string => readFileSync(p, 'utf8');
const determinism = read('docs/DETERMINISM.md');
const testing = read('docs/TESTING.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/DETERMINISM.md Arcade constants match src/core/data/arcade.ts', () => {
  it('states the Arcade arena width', () => {
    expect(determinism).toContain(`\`ARCADE_ARENA_WIDTH\` = ${String(ARCADE_ARENA_WIDTH)} px`);
  });
  it('states the current Arcade start columns', () => {
    expect(determinism).toContain(`now ${String(ARCADE_P1_START_X)} and ${String(ARCADE_P2_START_X)}`);
  });
  it('states STUN_IMMUNE_TICKS', () => {
    expect(determinism).toContain(`\`STUN_IMMUNE_TICKS\` (${String(STUN_IMMUNE_TICKS)};`);
  });
  it('states the juggle step and combo cap as now-values', () => {
    expect(determinism).toContain(`now ${String(JUGGLE_STUN_STEP)} and ${String(COMBO_STUN_CAP_TICKS)} in \`src/core/data/arcade.ts\``);
  });
  it('states the super combo stun cap', () => {
    expect(determinism).toContain(`now ${String(SUPER_COMBO_STUN_CAP_TICKS)}) game ticks`);
  });
  it('cites the aabb module that exists', () => {
    expect(determinism).toContain('src/core/math/aabb.ts');
    expect(existsSync('src/core/math/aabb.ts')).toBe(true);
  });
});

describe('docs/TESTING.md scripts exist in package.json', () => {
  it.each(['flake:hunt', 'range:probe', 'ability:gates', 'fallbacks:report', 'docs:gen', 'check:builder', 'pc:probe'])(
    'pnpm %s is documented and defined',
    (name) => {
      expect(testing).toContain(`\`pnpm ${name}\``);
      expect(pkg.scripts[name], name).toBeTruthy();
    },
  );
  it('script targets exist on disk', () => {
    for (const name of ['flake:hunt', 'range:probe', 'ability:gates', 'fallbacks:report', 'docs:gen']) {
      const file = /tsx (\S+\.ts)/.exec(pkg.scripts[name] ?? '')?.[1];
      expect(file, name).toBeTruthy();
      expect(existsSync(file as string), file).toBe(true);
    }
  });
});
