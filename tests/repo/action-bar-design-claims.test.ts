import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN_TICKS, COMBO_STUN_CAP_TICKS, ELEMENTAL_COOLDOWN_TICKS } from '../../src/core/data/arcade';
import * as minions from '../../src/core/data/arcade-minions';
import * as traps from '../../src/core/data/arcade-traps';
import { getCharacter } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { SIM_VERSION } from '../../src/core/version';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOC = readFileSync(`${ROOT}docs/design/action-bar-hero-kits.md`, 'utf8');
const all: Record<string, unknown> = { ...traps, ...minions };
const HEROES = '(curomo|ishimi|morblass|cyclonius|echo|wispera|fiara|lavax|sindarosa|pax|rokcore|treenoc)';

function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(`${ROOT}${d}`, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else out.push(p);
    }
  };
  walk(dir);
  return out;
}

describe('action-bar-hero-kits.md claims', () => {
  it('every cited .ts path exists (full path, or a name matching a file suffix under src/tools/tests)', () => {
    const files = [...listFiles('src'), ...listFiles('tools'), ...listFiles('tests')];
    // Files the slice table says a later slice creates.
    const planned = new Set(['arcade-kit-usage.test.ts', 'trap-swarm.ts', 'arcade-slots.ts']);
    const cited = [...new Set([...DOC.matchAll(/`([A-Za-z0-9_./-]+\.ts)`/g)].map((m) => m[1] as string))];
    expect(cited.length).toBeGreaterThan(25);
    for (const c of cited) {
      if (planned.has(c.split('/').pop() as string)) continue;
      const ok = existsSync(`${ROOT}${c}`) || files.some((f) => f.endsWith(`/${c}`));
      expect(ok, `cited file missing: ${c}`).toBe(true);
    }
  });

  it('planned files are described once, as new', () => {
    expect(DOC).not.toMatch(/new new/);
    expect(DOC).not.toMatch(/new file [^|]*\(new\)/);
  });

  it('cited ENABLED flags exist with the stated live or dark state', () => {
    const dark = ['LAVA_CRACK_ENABLED', 'STONE_SHELL_ENABLED', 'DUST_DEVIL_ENABLED', 'RESONANCE_CHIME_ENABLED', 'GNARLROOT_ENABLED', 'MINIONS_ENABLED'];
    for (const f of dark) {
      expect(DOC, f).toContain(f);
      expect(all[f], f).toBe(false);
    }
    for (const f of ['GRAVE_TUSKS_ENABLED', 'BRINE_LEECH_ENABLED', 'ASH_MAW_ENABLED', 'BLOAT_SLIME_ENABLED', 'RIME_URCHIN_ENABLED', 'EMBER_FLUTTER_ENABLED']) {
      expect(all[f], f).toBe(true);
    }
    for (const c of DOC.matchAll(/`([A-Z][A-Z_]+_ENABLED)`/g)) expect(c[1] as string in all, c[1]).toBe(true);
  });

  it('the table has the 12 heroes, all real characters, and wispera is not started', () => {
    expect(SIM_VERSION).toBeGreaterThanOrEqual(166);
    const rows = [...DOC.matchAll(new RegExp(`^\\| ${HEROES} \\| (water|air|fire|earth) \\|`, 'gm'))];
    expect(rows).toHaveLength(12);
    for (const m of rows) expect(getCharacter(characterId(m[1] as string)), m[1]).toBeDefined();
    expect(DOC).toMatch(/\| wispera \| air \|.*\| not started \|/);
  });

  it('cooldowns and numbers match the sim data', () => {
    const cooldowns: Array<[string, number]> = [
      ['LEECH_COOLDOWN_TICKS', 600], ['SLIME_COOLDOWN_TICKS', 500], ['URCHIN_COOLDOWN_TICKS', 550], ['DEVIL_COOLDOWN_TICKS', 650],
      ['CHIME_COOLDOWN_TICKS', 500], ['FLUTTER_COOLDOWN_TICKS', 500], ['LAVA_COOLDOWN_TICKS', 600], ['MAW_COOLDOWN_TICKS', 550],
      ['TUSK_COOLDOWN_TICKS', 700], ['SHELL_COOLDOWN_TICKS', 650], ['GNARL_COOLDOWN_TICKS', 700],
    ];
    for (const [k, v] of cooldowns) expect(all[k], k).toBe(v);
    expect(DOC).toMatch(/Brine Leech[^\n]*\| minion \| 600, 1, 5 hp/);
    expect(DOC).toMatch(/Ashen Maw: bite 18 damage, root 60 ticks/);
    const nums: Array<[string, number]> = [
      ['LEECH_TITHE_HP', 5], ['LEECH_LATCH_TICKS', 150], ['MAW_DAMAGE', 18], ['MAW_ROOT_TICKS', 60], ['URCHIN_DAMAGE', 12], ['URCHIN_STUN_TICKS', 36],
      ['CHIME_DAMAGE', 14], ['CHIME_RING_GAP_TICKS', 50], ['DEVIL_HP', 10], ['SHELL_HP', 40], ['GNARL_REACH_PX', 140], ['GNARL_DAMAGE', 8],
      ['LAVA_POOL_TICKS', 100], ['MOTH_DAMAGE', 20], ['MOTH_BLAST_PX', 56],
    ];
    for (const [k, v] of nums) expect(all[k], k).toBe(v);
    expect(COMBO_STUN_CAP_TICKS).toBe(60);
    expect(traps.TUSK_STUN_TICKS).toBeGreaterThan(COMBO_STUN_CAP_TICKS);
    expect(CLEANSE_COOLDOWN_TICKS).toBe(500);
    expect(DOC).toContain('500 ticks for every element');
    expect(traps.ELEMENTAL_NAMES.slice(1, 5)).toEqual(['Ember', 'Cleanse', 'Stoneskin', 'Gale']);
    expect(ELEMENTAL_COOLDOWN_TICKS[2]).toBe(1250);
  });

  it('cited idea files exist', () => {
    const links = [...DOC.matchAll(/\(\.\.\/\.\.\/(ideas\/[a-z-]+\/[a-z0-9-]+\.md)\)/g)];
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const m of links) expect(existsSync(`${ROOT}${m[1] as string}`), m[1]).toBe(true);
  });
});
