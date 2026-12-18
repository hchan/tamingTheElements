import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { SIM_VERSION } from '../../src/core/version';
import { CMD_MAX } from '../../src/core/sim/commands';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT } from '../../src/core/sim/state';
import { CLEANSE_COOLDOWN_TICKS, ELEMENTAL_COOLDOWN_TICKS, ELEMENTAL_TICKS, SUPPORT_HEAL_COOLDOWN_TICKS } from '../../src/core/data/arcade-traps';
import { METER_BAR, WEATHER_CHARGE_FULL } from '../../src/core/data/arcade';
import { SNAPBACK_COST } from '../../src/core/data/arcade-snapback';
import { MINIONS_ENABLED } from '../../src/core/data/arcade-minions';

const doc = readFileSync(join(ROOT, 'docs/design/archon-magic.md'), 'utf8');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

describe('docs/design/archon-magic.md', () => {
  it('states the current SIM_VERSION and command mask width', () => {
    expect(doc).toContain(`SIM_VERSION is ${String(SIM_VERSION)}`);
    expect(doc).toContain('`CMD_MAX = 0x3ffff`');
    expect(CMD_MAX).toBe(0x3ffff);
  });

  it('is still design only: no withMagic flag, no ArcadeT.magic, no arcade-magic data file', () => {
    expect(doc).toContain('`withMagic` is not built');
    expect(Object.keys(DEFAULT_SIM_FLAGS)).not.toContain('withMagic');
    expect(Object.keys(ArcadeT)).not.toContain('magic');
    expect(existsSync(join(ROOT, 'src/core/data/arcade-magic.ts'))).toBe(false);
  });

  it('the planned ArcadeT.magic index 26 is the next free slot (ARCADE_T is 26) and the weather-charge template is a 1000 scale', () => {
    expect(doc).toContain('`ArcadeT.magic = 26`');
    expect(doc).toContain('`ARCADE_T` 26 -> 27');
    expect(ARCADE_T).toBe(26);
    expect(Math.max(...Object.values(ArcadeT))).toBe(ARCADE_T - 1);
    expect(ARCADE_TEAM_BASE).toBeGreaterThan(0);
    expect(WEATHER_CHARGE_FULL).toBe(1000);
  });

  it('the spell pacing it quotes matches the data (Cleanse 500, elemental table, buff 250, heal 400, snapback one bar)', () => {
    expect(CLEANSE_COOLDOWN_TICKS).toBe(500);
    expect(ELEMENTAL_COOLDOWN_TICKS).toEqual([0, 1750, 1250, 1750, 1750, 0]);
    expect(ELEMENTAL_TICKS).toBe(250);
    expect(SUPPORT_HEAL_COOLDOWN_TICKS).toBe(400);
    expect(SNAPBACK_COST).toBe(METER_BAR);
    expect(doc).toContain('[-, fire 1750, water 1250, earth 1750, air 1750, void 0]');
  });

  it('DRIFT: the doc lists 7 SimFlags, the code has more (walkSwapInPlace, xTrainingHitStun, yAssist and the experimental ones)', () => {
    expect(doc).toContain('SimFlags today: rulesetArcade, testerCapture, walkAboveActionBar, withCrowdControl, withOverTime, withSummons,');
    const keys = Object.keys(DEFAULT_SIM_FLAGS);
    expect(keys.length).toBe(13);
    for (const k of ['walkSwapInPlace', 'xTrainingHitStun', 'yAssist']) expect(keys).toContain(k);
  });

  it('cited source paths exist, minions are still dark, and no source mentions withMagic', () => {
    for (const p of [
      'src/core/version.ts', 'src/core/sim/commands.ts', 'src/core/sim/systems/arcade/support.ts', 'src/core/sim/systems/arcade/snapback.ts',
      'src/core/sim/systems/swap.ts', 'src/game/app/arcade-setup.ts', 'src/game/scenes/arena-logic.ts', 'tools/gen/record-golden.ts',
      'tools/gen/arcade-moves.ts', 'tools/gen/arcade-script.ts', 'tools/sim/run-match-sim.ts', 'src/core/sim/systems/arcade/round.ts',
      'src/core/sim/systems/arcade/snag.ts', 'src/core/tester/cheats.ts', 'tests/repo/no-team-block-alias.test.ts',
      'ideas/brainstorm/archon-magic-resource.md',
    ]) expect(existsSync(join(ROOT, p)), p).toBe(true);
    expect(MINIONS_ENABLED).toBe(false);
    expect(read('src/core/flags.ts')).not.toContain('withMagic');
  });
});
