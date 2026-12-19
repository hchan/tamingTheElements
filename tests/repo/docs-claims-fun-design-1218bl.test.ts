import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/FUN-DESIGN.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/FUN-DESIGN.md claims', () => {
  it('pnpm scripts the doc tells you to run exist in package.json', () => {
    for (const s of ['ai:duel', 'ai:stalemates', 'ai:wallpin', 'fun:report', 'balance:compare', 'replay:verify', 'size:check', 'sim:match']) {
      expect(doc, s).toContain(`pnpm ${s}`);
      expect(pkg.scripts[s], s).toBeDefined();
    }
    // The doc calls fun:compare "planned"; code truth: it is still not a script.
    expect(doc).toContain('a planned `fun:compare` script');
    expect(pkg.scripts['fun:compare']).toBeUndefined();
  });

  it('system files named for each Arcade feature exist', () => {
    for (const f of ['hit', 'stun', 'knockback', 'combo', 'input', 'meter', 'super', 'tag', 'dash', 'guard', 'clash', 'walk']) {
      expect(existsSync(`src/core/sim/systems/arcade/${f}.ts`), f).toBe(true);
    }
    for (const p of [
      'src/core/data/arcade.ts',
      'src/core/flags.ts',
      'src/core/sim/step.ts',
      'src/core/sim/clock.ts',
      'src/core/net/session.ts',
      'src/game/fx/event-fx.ts',
      'src/game/fx/arena-camera.ts',
      'src/game/fx/arena-pan.ts',
      'src/game/audio/sound-map.ts',
      'tools/sim/wall-pin-probe.ts',
      'tools/sim/move-probe.ts',
      'tools/sim/super-timing.ts',
      'tools/sim/arcade-ai-v1',
    ]) {
      expect(existsSync(p), p).toBe(true);
    }
  });

  it('constants and flags named in the doc exist at the cited values', () => {
    const data = read('src/core/data/arcade.ts');
    expect(data).toContain('export const ARCADE_ARENA_WIDTH = 1920;');
    expect(doc).toContain('x 0..1920 (`ARCADE_ARENA_WIDTH`');
    expect(data).toMatch(/export const APOCALYPSE_ENABLED: boolean = true;/);
    expect(read('src/core/flags.ts')).toContain('readonly rulesetArcade: boolean;');
    expect(read('src/core/sim/state.ts')).toContain('export const ARCADE_W = HAZARD_BASE + HAZARD_STRIDE;');
    expect(doc).toContain('ARCADE_W = HAZARD_BASE + HAZARD_STRIDE');
    expect(read('src/core/sim/systems/movement.ts')).toContain('export function facingFor(');
  });

  it('drift: ARCADE_AI_STALE_TICKS is 400 but lives in scripted-ai/arcade-steer.ts, not data/arcade.ts', () => {
    expect(doc).toContain('`ARCADE_AI_STALE_TICKS` (400 ticks)');
    expect(read('src/core/agents/scripted-ai/arcade-steer.ts')).toContain('export const ARCADE_AI_STALE_TICKS = 400;');
    expect(read('src/core/data/arcade.ts')).not.toContain('ARCADE_AI_STALE_TICKS');
  });

  it('guard tests the doc cites exist', () => {
    for (const t of [
      'fun-design-arcade-sizes',
      'arcade-playfield-hud',
      'arcade-moves-coverage',
      'fun-gate',
      'classic-hash-pins',
      'archon-quirks-doc',
      'sprite-sheets',
      'bake-rig-core',
    ]) {
      expect(doc, t).toContain(`tests/repo/${t}`);
      expect(existsSync(`tests/repo/${t}.test.ts`), t).toBe(true);
    }
  });
});
