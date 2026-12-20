import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/CC-ANIMATION-AUDIT.md');

describe('docs/CC-ANIMATION-AUDIT.md claims', () => {
  it('every renderer and sim file the doc names exists', () => {
    for (const p of [
      'src/game/fx/cc-fx.ts',
      'src/game/fx/cc-fx-look.ts',
      'src/game/fx/cc-view.ts',
      'src/game/fx/cc-view-painters.ts',
      'src/game/fx/status-ring.ts',
      'src/game/fx/status-fx.ts',
      'src/game/fx/status-fx-view.ts',
      'src/game/fx/status-dot-view.ts',
      'src/game/fx/cleanse-fx.ts',
      'src/game/fx/defence-fx.ts',
      'src/game/hud/status-icons.ts',
      'src/core/sim/systems/status.ts',
      'src/core/sim/systems/arcade/cc.ts',
      'src/core/sim/systems/arcade/wound.ts',
      'src/core/sim/systems/arcade/over-time.ts',
      'src/core/sim/systems/arcade/trap.ts',
      'src/core/sim/systems/arcade/snag.ts',
      'ideas/in-progress/crowd-control-animations.md',
    ]) {
      expect(existsSync(p), p).toBe(true);
    }
  });

  it('RING_STATUSES and DOT_LOOP_STATUSES match the ids the doc lists', () => {
    expect(doc).toContain('`RING_STATUSES = [5, 6, 7, 9, 10]`');
    expect(read('src/game/fx/status-ring.ts')).toContain('RING_STATUSES: readonly number[] = [5, 6, 7, 9, 10]');
    expect(doc).toContain('`DOT_LOOP_STATUSES` = 8, 14-22');
    expect(read('src/game/fx/status-dot-view.ts')).toContain('new Set([8, 14, 15, 16, 17, 18, 19, 20, 21, 22])');
  });

  it('StatusId carries the ids 1-22 in the per-status table', () => {
    const src = read('src/core/sim/systems/status.ts');
    const ids: Record<string, number> = {
      adrenaline: 1, fireDance: 2, rockArmour: 3, translucent: 4, tornado: 5, iceBlast: 6, superSpeed: 7, superArmour: 8,
      superSlow: 9, dazed: 10, iced: 11, downed: 12, silenced: 13, ccWard: 14, kindled: 15, thorns: 16, wound: 17,
      burning: 18, venom: 19, mending: 20, bleed: 21, static: 22,
    };
    for (const [name, id] of Object.entries(ids)) {
      expect(src, name).toMatch(new RegExp(`\\b${name}: ${String(id)}\\b`));
      expect(doc, `row ${String(id)}`).toContain(`| ${String(id)} | ${name}`);
    }
  });

  it('bleed is live and static is live, as the doc says', () => {
    const arcade = read('src/core/data/arcade.ts');
    expect(arcade).toContain('BLEED_ENABLED: boolean = true');
    expect(arcade).toContain('STATIC_ENABLED: boolean = true');
    expect(doc).toContain('`BLEED_ENABLED = true` since SIM_VERSION 166');
    expect(doc).toContain('live since SIM_VERSION 170: `STATIC_ENABLED`');
    // Drift: the doc stops at id 22; the code now also defines id 23 (blinded).
    expect(read('src/core/sim/systems/status.ts')).toMatch(/\bblinded: 23\b/);
  });

  it('HUD chip keys and words exist for the chips the doc names', () => {
    const icons = read('src/game/hud/status-icons.ts');
    expect(icons).toContain('export const CC_ICONS');
    expect(icons).toContain('export const STATUS_WORD');
    for (const word of ['BURN', 'VENOM', 'MEND', 'BLEED', 'SHOCK', 'WOUND', 'THORNS']) {
      expect(doc, `${word} in doc`).toContain(`\`${word}\``);
      expect(icons, `${word} in status-icons.ts`).toContain(`'${word}'`);
    }
    // The doc names the dazed, iced, downed and silenced chips in prose only; the code words are DAZED, ICED, DOWN, SILENCED.
    // Drift: the code also has BLIND and FROZEN words that the doc does not mention.
    for (const word of ['DAZED', 'ICED', 'DOWN', 'SILENCED', 'BLIND', 'FROZEN']) expect(icons, word).toContain(`'${word}'`);
  });
});
