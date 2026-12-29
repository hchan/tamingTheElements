import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';
import { existsInRepo } from './helpers/repo-files';

const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const lines = (p: string): number => read(p).split('\n').length - 1;
const magic = read('docs/design/archon-magic.md');
const inv = read('docs/legacy/INVENTORY.md');
const state = read('src/core/sim/state.ts');
const traps = read('src/core/data/arcade-traps.ts');
const flags = read('src/core/flags.ts');

const backticked = (text: string): string[] => [...text.matchAll(/`([^`\s]+)`/g)].map((m) => m[1] as string);

describe('docs/design/archon-magic.md claims', () => {
  it('SIM_VERSION cited is the current one', () => {
    const cited = Number(/SIM_VERSION is (\d+)/.exec(magic)?.[1]);
    const current = Number(/export const SIM_VERSION = (\d+);/.exec(read('src/core/version.ts'))?.[1]);
    expect(cited).toBe(current);
  });

  it('CMD_MAX is 0x3ffff and bit 17 is assist', () => {
    expect(magic).toContain('CMD_MAX = 0x3ffff');
    expect(read('src/core/sim/commands.ts')).toContain('export const CMD_MAX = 0x3ffff;');
    expect(read('src/core/sim/commands.ts')).toContain('assist: 1 << 17,');
    expect(read('src/core/sim/commands.ts')).toContain('cleanse: 1 << 9,');
    expect(read('src/core/sim/commands.ts')).toContain('elemental: 1 << 10,');
  });

  it('spell pacing constants match the data', () => {
    expect(magic).toContain('`CLEANSE_COOLDOWN_TICKS` 500');
    expect(traps).toContain('export const CLEANSE_COOLDOWN_TICKS = 500;');
    expect(magic).toContain('[-, fire 1750, water 1250, earth 1750, air 1750, void 0]');
    expect(traps).toContain('ELEMENTAL_COOLDOWN_TICKS: readonly number[] = [0, 1750, 1250, 1750, 1750, 0];');
    expect(magic).toContain('`ELEMENTAL_TICKS` 250');
    expect(traps).toContain('export const ELEMENTAL_TICKS = 250;');
    expect(magic).toContain('heal 400');
    expect(traps).toContain('export const SUPPORT_HEAL_COOLDOWN_TICKS = 400;');
  });

  it('snapback costs one bar', () => {
    expect(magic).toContain('`SNAPBACK_COST`, 1 bar');
    expect(read('src/core/data/arcade-snapback.ts')).toContain('export const SNAPBACK_COST = METER_BAR;');
  });

  it('team block layout: ARCADE_T 27, supportReadyAt 25, magic 26 (M2a)', () => {
    expect(magic).toContain('`ArcadeT.magic = 26`, `ARCADE_T` 26 -> 27');
    expect(state).toContain('export const ARCADE_T = 27;');
    expect(state).toMatch(/supportReadyAt: 25, magic: 26,/);
  });

  it('entity fields reused for locks keep their indices (cleanseReadyAt 24, elemReadyAt 22)', () => {
    expect(magic).toContain('`ArcadeE.cleanseReadyAt` (24)');
    expect(magic).toContain('`elemReadyAt` (22)');
    expect(state).toContain('elemReadyAt: 22,');
    expect(state).toContain('cleanseReadyAt: 24,');
  });

  it('weatherCharge is the template resource and round.ts zeroes it', () => {
    expect(state).toMatch(/weatherCharge: 23,/);
    expect(read('src/core/sim/systems/arcade/round.ts')).toContain('s.arcade[b + ArcadeT.weatherCharge] = 0;');
  });

  it('withMagic is built (M2a) and the listed SimFlags exist', () => {
    expect(magic).toContain('slice M2a built');
    for (const f of ['withMagic', 'rulesetArcade', 'testerCapture', 'walkAboveActionBar', 'withCrowdControl', 'withOverTime', 'withSummons', 'withWeather']) {
      expect(magic, f).toContain(f);
      expect(flags, f).toContain(`readonly ${f}: boolean;`);
    }
  });

  it('M9 built the arcade-magic golden and the doc no longer calls it planned', () => {
    for (const p of ['tools/gen/arcade-magic.ts', 'tests/fixtures/replays/arcade-magic.replay.json']) {
      expect(existsSync(join(root, p)), p).toBe(true);
      expect(magic).not.toContain(`${p} (planned)`);
    }
  });

  it('M6b built magic-orbs-view.ts and the doc no longer calls it planned', () => {
    expect(existsSync(join(root, 'src/game/hud/magic-orbs-view.ts'))).toBe(true);
    expect(magic).not.toContain('src/game/hud/magic-orbs-view.ts (planned)');
  });

  it('M7 built magic-read.ts and the doc no longer calls it planned', () => {
    expect(existsSync(join(root, 'src/core/sim/magic-read.ts'))).toBe(true);
    expect(magic).not.toContain('src/core/sim/magic-read.ts (planned)');
  });

  it('M1 files built by archon-magic-data-math exist and are no longer marked planned', () => {
    for (const p of ['src/core/data/arcade-magic.ts', 'src/core/sim/systems/arcade/magic-math.ts']) {
      expect(magic, p).not.toContain(`${p} (planned)`);
      expect(existsSync(join(root, p)), p).toBe(true);
    }
  });

  it('the related ideas exist', () => {
    for (const f of ['archon-magic-resource', 'archon-freeze-heal-remove', 'archon-adept-minion-foundation']) {
      expect(['brainstorm', 'in-progress', 'done'].some((d) => existsSync(join(root, `ideas/${d}/${f}.md`))), f).toBe(true);
    }
  });

  it('flags named in the doc have the stated state (minions live since SIM_VERSION 184)', () => {
    expect(magic).toContain('`MINIONS_ENABLED = true`');
    expect(read('src/core/data/arcade-minions.ts')).toContain('export const MINIONS_ENABLED = true;');
    expect(magic).toContain('`FREEZE_RIDER_ENABLED`');
    expect(read('src/core/data/arcade.ts')).toMatch(/export const FREEZE_RIDER_ENABLED(: boolean)? = false;/);
  });

  it('existing source paths cited in the doc exist', () => {
    const paths = backticked(magic)
      .map((t) => t.replace(/:.*$/, ''))
      .filter((t) => /^(src|tools|tests)\/[\w./-]+\.(ts|json)$/.test(t));
    expect(paths.length).toBeGreaterThan(8);
    const planned = ['arcade-magic', 'magic-math', 'magic-read', 'magic-orbs-view', 'tools/gen/arcade-magic', 'arcade-magic.replay', 'spell-freeze', 'spell-remove', 'systems/arcade/magic.ts', 'hud/magic-orbs.ts'];
    const missing = paths.filter((p) => !planned.some((q) => p.includes(q)) && !existsSync(join(root, p)));
    expect(missing).toEqual([]);
  });

  it('the two files it calls over 500 lines still are, by the measured counts', () => {
    // Re-pinned after M7 added the read facades (view.ts 502 -> 506, observation.ts 515 -> 517, then 527 after M7b, 530 after the dark minion hp, 534 after the assist view). view.ts and observation.ts are pinned as ceilings, not exact counts.
    expect(magic).toContain('`src/core/sim/view.ts` under 600 lines (already over 500)');
    expect(lines('src/core/sim/view.ts')).toBeGreaterThan(500);
    expect(lines('src/core/sim/view.ts')).toBeLessThan(600);
    expect(magic).toContain('`src/core/agents/observation.ts` under 600 lines (already over 500');
    expect(lines('src/core/agents/observation.ts')).toBeGreaterThan(500);
    expect(lines('src/core/agents/observation.ts')).toBeLessThan(600);
  });

  it('the Classic team block alias guard test exists and TEAM_STRIDE is 2', () => {
    expect(existsSync(join(root, 'tests/repo/no-team-block-alias.test.ts'))).toBe(true);
    expect(magic).toContain('`TEAM_STRIDE` 2');
    expect(state).toMatch(/TEAM_STRIDE = 2;/);
  });

  it('the support-pool helper idx and snag root writer the doc names exist', () => {
    expect(read('src/core/sim/systems/arcade/support.ts')).toMatch(/const idx\b|function idx\b/);
    expect(read('src/core/sim/systems/arcade/snag.ts')).toMatch(/snagHit/);
    expect(read('src/core/sim/systems/arcade/trap.ts')).toMatch(/douseTraps/);
    expect(read('src/core/sim/systems/arcade/trap.ts')).toMatch(/clearTraps/);
  });
});

describe('docs/legacy/INVENTORY.md claims', () => {
  const scripts = inv.split('## `src/*.js`')[1]?.split('## Other legacy files')[0] ?? '';
  const rows = scripts.split('\n').filter((l) => l.startsWith('| `'));

  it('lists 24 scripts, matching its heading, each with a .js name', () => {
    expect(inv).toContain('## `src/*.js` (24 scripts)');
    expect(rows).toHaveLength(24);
    for (const r of rows) expect(r).toMatch(/^\| `[\w]+\.js` \|/);
  });

  it('the retirement tag exists in the docs and ARCHIVE.md agrees', () => {
    expect(inv).toContain('`legacy-crafty-1.0`');
    expect(read('docs/legacy/ARCHIVE.md')).toContain('legacy-crafty-1.0');
    expect(existsInRepo(root, 'war')).toBe(false);
  });

  it('linked sibling docs exist', () => {
    expect(existsSync(join(root, 'docs/legacy/ARCHIVE.md'))).toBe(true);
    expect(existsSync(join(root, 'docs/legacy/KNOWN-BUGS.md'))).toBe(true);
    expect(existsSync(join(root, 'docs/legacy/home.md'))).toBe(true);
    expect(existsSync(join(root, 'docs/legacy/TODO-legacy.md'))).toBe(true);
  });

  it('New-home paths with a full src/ or tools/ path exist, except the pinned plans', () => {
    const paths = [...inv.matchAll(/`((?:src|tools|public)\/[^`\s*{}+]+\.[a-z]+)`/g)].map((m) => m[1] as string);
    expect(paths.length).toBeGreaterThan(15);
    expect(paths.filter((p) => !existsSync(join(root, p)))).toEqual([]);
  });

  it('bare rules/ and sim/systems paths resolve under src/core', () => {
    for (const p of ['rules/describe.ts', 'rules/progression.ts', 'sim/systems/rest.ts', 'sim/systems/swap.ts', 'sim/systems/projectile.ts']) {
      expect(inv, p).toContain(p);
      expect(existsSync(join(root, 'src/core', p)), p).toBe(true);
    }
  });

  it('art new homes are still plans: art/png and art/diagrams do not exist', () => {
    expect(inv).toContain('`art/png/**`');
    expect(inv).toContain('`art/diagrams/`');
    expect(existsInRepo(root, 'art/png')).toBe(false);
    expect(existsInRepo(root, 'art/diagrams')).toBe(false);
  });

  it('sim/systems/{movement,health,...}: movement exists, health is not a file', () => {
    expect(inv).toContain('sim/systems/{movement,health,...}.ts');
    expect(existsSync(join(root, 'src/core/sim/systems/movement.ts'))).toBe(true);
    expect(existsSync(join(root, 'src/core/sim/systems/health.ts'))).toBe(false);
  });

  it('the generated asset manifest and asset tools it points at exist', () => {
    expect(existsSync(join(root, 'src/game/assets/manifest.generated.json'))).toBe(true);
    expect(existsSync(join(root, 'tools/assets'))).toBe(true);
    expect(existsSync(join(root, 'public/assets'))).toBe(true);
  });
});
