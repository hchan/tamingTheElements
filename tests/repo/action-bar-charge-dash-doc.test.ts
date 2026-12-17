import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHARGE_COOLDOWN_TICKS, CHARGE_DAMAGE, CHARGE_SPEED_MULT, CHARGE_STUN_TICKS, CHARGE_TICKS, DASH_CANCEL_TICKS,
  DASH_COOLDOWN_TICKS, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_SPEED_MULT, DASH_TICKS,
} from '../../src/core/data/arcade';
import {
  TRAP_ARM_TICKS, TRAP_COOLDOWN_TICKS, TRAP_LIFE_TICKS, TRAP_MIN_GAP_PX, TRAP_PLACE_PX, TRAP_TEAM_MAX,
} from '../../src/core/data/arcade-traps';
import { LEGACY_RACES, getCharacter } from '../../src/core/data/characters';
import { heroStyleOf } from '../../src/core/data/hero-style';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOC = readFileSync(`${ROOT}docs/design/action-bar-kits.md`, 'utf8');
const SECTION = DOC.split(/^## 7\. Charge and Dash melee use cases.*$/m)[1]?.split(/^## /m)[0] ?? '';
const ELEMENTS = ['water', 'air', 'fire', 'earth'];

function names(cell: string): string[] {
  return cell.split(',').map((c) => c.trim()).filter((c) => c !== '' && c !== 'none');
}

/** Table rows keyed by element: [charge heroes, dash-only heroes, four use-case cells]. */
function rows(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of SECTION.matchAll(/^\|\s*(water|air|fire|earth)\s*\|(.+)\|\s*$/gm)) {
    out[m[1] as string] = (m[2] as string).split('|').map((c) => c.trim());
  }
  return out;
}

describe('action-bar-kits Charge and Dash table matches the roster and sim data', () => {
  it('the section exists with one row per element', () => {
    expect(Object.keys(rows()).sort()).toEqual([...ELEMENTS].sort());
  });

  it('each element row lists exactly the 12 races: melee heroes under Charge, ranged under Dash only', () => {
    const table = rows();
    const seen: string[] = [];
    for (const el of ELEMENTS) {
      const heroes = LEGACY_RACES.filter((id) => getCharacter(id).element === el);
      const melee = heroes.filter((id) => heroStyleOf(id) === 'melee').map(String).sort();
      const ranged = heroes.filter((id) => heroStyleOf(id) === 'ranged').map(String).sort();
      const row = table[el] ?? [];
      expect(names(row[0] ?? '').sort(), `${el} charge heroes`).toEqual(melee);
      expect(names(row[1] ?? '').sort(), `${el} dash-only heroes`).toEqual(ranged);
      for (const cell of row.slice(2, 6)) expect(cell.length, `${el} use-case cell`).toBeGreaterThan(10);
      seen.push(...melee, ...ranged);
    }
    expect(seen.sort()).toEqual(LEGACY_RACES.map(String).sort());
  });

  it('the pinned sim numbers agree', () => {
    const n = (re: RegExp): number[] => (re.exec(SECTION)?.slice(1) ?? []).map(Number);
    expect(n(/Charge: (\d+) ticks, (\d+)x speed, cooldown (\d+) ticks, (\d+) damage, (\d+) ticks hit-stun/))
      .toEqual([CHARGE_TICKS, CHARGE_SPEED_MULT, CHARGE_COOLDOWN_TICKS, CHARGE_DAMAGE, CHARGE_STUN_TICKS]);
    expect(n(/Dash: (\d+) ticks, (\d+)x speed, invulnerable ticks (\d+) to (\d+), recovery (\d+), cooldown (\d+), cancel window (\d+)/))
      .toEqual([DASH_TICKS, DASH_SPEED_MULT, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_COOLDOWN_TICKS, DASH_CANCEL_TICKS]);
  });
});

describe('action-bar-kits status line and section 1 trap numbers match src/core', () => {
  it('the status line does not claim "No `src/core` change"', () => {
    const status = /^Status:.*$/m.exec(DOC)?.[0] ?? '';
    expect(status).not.toBe('');
    expect(status).not.toContain('No `src/core` change');
  });

  it('the Trap line pins the trap constants', () => {
    const line = (/^- The Trap is one global mechanic[\s\S]*?\)\./m.exec(DOC)?.[0] ?? '').replace(/\s+/g, ' ');
    const m = /plant (\d+) px ahead, arm (\d+) ticks, life (\d+)-(\d+) ticks, cooldown (\d+) ticks, team cap (\d+), minimum gap (\d+) px/.exec(line);
    expect(m, 'trap line').not.toBeNull();
    const lives = TRAP_LIFE_TICKS.slice(1);
    expect((m ?? []).slice(1).map(Number)).toEqual([
      TRAP_PLACE_PX, TRAP_ARM_TICKS, Math.min(...lives), Math.max(...lives), TRAP_COOLDOWN_TICKS, TRAP_TEAM_MAX, TRAP_MIN_GAP_PX,
    ]);
  });
});
