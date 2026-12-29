/**
 * Pins the Arcade numbers docs/ARCHITECTURE.md states (dash, charge, run, weather, clash, tag) to src/core/data/arcade.ts.
 * Read-only on both; the hazard warning and rest heal claims are deliberately not pinned here.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as A from '../../src/core/data/arcade';

const doc = readFileSync(new URL('../../docs/ARCHITECTURE.md', import.meta.url), 'utf8').replace(
  /\s+/g,
  ' ',
);

/** Template tag that stringifies the numbers. */
const p = (s: TemplateStringsArray, ...v: number[]): string =>
  s.reduce((a, t, i) => a + t + (i < v.length ? String(v[i]) : ''), '');

const claims: readonly (readonly [string, string])[] = [
  ['dash length and speed', p`${A.DASH_TICKS} ticks at ${A.DASH_SPEED_MULT}x speed`],
  ['dash invulnerability', p`dash ticks ${A.DASH_INVULN_FROM}..${A.DASH_INVULN_TO}`],
  ['dash cancel window', p`a dash within ${A.DASH_CANCEL_TICKS} ticks`],
  ['charge length and speed', p`${A.CHARGE_TICKS} ticks at ${A.CHARGE_SPEED_MULT}x speed`],
  ['charge step', p`at most ${A.CHARGE_MAX_STEP_PX} px a step`],
  [
    'charge hit',
    p`the ${A.CHARGE_DAMAGE}-damage hit with ${A.CHARGE_STUN_TICKS} ticks of stun, ${A.METER_CHARGE} meter`,
  ],
  ['run length', p`for ${A.RUN_BOOST_TICKS} ticks`],
  ['run cooldown', p`the ${A.RUN_BOOST_COOLDOWN_TICKS}-tick cooldown`],
  ['run numbers with the Run switches off', p`a run is ${A.RUN_TICKS} ticks, the cooldown ${A.RUN_COOLDOWN_TICKS}`],
  ['weather length', p`weather for ${A.WEATHER_TICKS} game ticks`],
  ['weather lockout', p`a ${A.WEATHER_COOLDOWN_TICKS}-tick lockout`],
  ['weather recovery', p`first ${A.WEATHER_RECOVERY_TICKS} ticks are cast recovery`],
  ['clash survivor damage', p`max(hp - loserHp / ${A.CLASH_LOSER_DIV}, hp / ${A.CLASH_FLOOR_DIV})`],
  ['clash meter', p`each side gains ${A.METER_CLASH} meter`],
  ['tag cooldown', p`books ${A.TAG_COOLDOWN_TICKS} game ticks`],
  [
    'tag invulnerability',
    p`${A.TAG_INVULN_TICKS} ticks of invulnerability, ${A.KO_ENTRANCE_INVULN_TICKS} after a KO auto-swap`,
  ],
];

describe('ARCHITECTURE.md Arcade numbers match src/core/data/arcade.ts', () => {
  it.each(claims)('%s', (_name, phrase) => {
    expect(doc, `docs/ARCHITECTURE.md should contain "${phrase}"`).toContain(phrase);
  });

  it('the run lasts 3 s with a 5 s cooldown and the weather 10 s (50 ticks per second)', () => {
    expect(A.RUN_BOOST_TICKS / 50).toBe(3);
    expect(A.RUN_BOOST_COOLDOWN_TICKS / 50).toBe(5);
    expect(A.WEATHER_TICKS / 50).toBe(10);
  });
});
