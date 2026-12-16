import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHARGE_COOLDOWN_TICKS, CHARGE_DAMAGE, CHARGE_SPEED_MULT, CHARGE_STUN_TICKS, CHARGE_TICKS, DASH_CANCEL_TICKS,
  DASH_COOLDOWN_TICKS, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_SPEED_MULT, DASH_TICKS,
} from '../../src/core/data/arcade';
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
