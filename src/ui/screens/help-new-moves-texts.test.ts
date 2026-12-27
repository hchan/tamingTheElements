import { describe, expect, it } from 'vitest';
import { MAGIC_SPELLS, MagicSpell } from '@core/menu-index';
import { COMMON_EFFECT } from '../../game/platform/ability-text';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { commonAbilities } from './guide-data';
import { MAGIC_ROWS } from './help-controls';
import { LESSONS, lessons } from './help-guide';

/**
 * Help, Guide and tooltip texts against the live rules (ideas/done/help-texts-match-new-moves-1227.md). The rules are proven
 * in core: dash.test.ts (double tap), buffer.test.ts (both attacks cast the Super), cast-abort.test.ts, magic.test.ts (orb
 * start, gain, cap), support-cleanse.test.ts (shared wait), assist-hit.test.ts (a hit ends the assist). The numbers are
 * pinned to core by tests/repo/help-new-moves-texts.test.ts.
 */
const lesson = (title: string, list = LESSONS): string => list.find((l) => l.title === title)?.text ?? '';
const row = (action: string): string => MAGIC_ROWS.find((r) => r.action === action)?.keys ?? '';
const card = (id: string): string => commonAbilities(DEFAULT_BINDINGS).find((c) => c.id === id)?.effect ?? '';

describe('help texts match the live moves', () => {
  it('says how many orbs a team holds, starts with and gains', () => {
    expect(row('Magic orbs')).toContain('holds up to 3, starts each round with 1 and gains 1 every 10 s');
  });

  it('names everything Cleanse ends and the shared wait after a partner move', () => {
    for (const word of ['roots', 'slows', 'burn', 'venom', 'bleed', 'shock']) expect(row('Cleanse')).toContain(word);
    expect(MAGIC_SPELLS[MagicSpell.PartnerCleanse].lockTicks).toBe(0);
    expect(row('Partner Cleanse')).toContain('Cleanse and Bench Heal wait 10 s');
    expect(row('Bench Heal')).toContain('Bench Heal and Partner Cleanse wait 8 s');
    expect(card('cleanse')).toContain('Cleanse then waits 10 s');
  });

  it('tells the Guard feint on the Guide card and tooltip', () => {
    expect(COMMON_EFFECT.guard).toContain('A fresh press also cancels your own unlanded swing or new shot.');
    expect(card('guard')).toBe(COMMON_EFFECT.guard);
  });

  it('tells the double press Dash and the two-attack Super, and that the meter-full Super is once a round', () => {
    expect(COMMON_EFFECT.dash).toContain('Pressing a direction twice quickly dashes too.');
    expect(lesson('Dash')).toContain('press a direction twice');
    expect(COMMON_EFFECT.super).toContain('pressing both attacks together casts it too');
    expect(COMMON_EFFECT.super).toContain('once a round');
    expect(lesson('Super')).toContain('both attacks');
  });

  it('does not name the G key for Assist when G does something else', () => {
    expect(lesson('Assist', lessons(true, true))).toContain('G or a right stick flick');
    expect(lesson('Assist', lessons(true, false))).toContain('a right stick flick (gamepad)');
    expect(lesson('Assist', lessons(true, false))).not.toContain('G or');
    expect(lesson('Assist', lessons(false, false))).not.toContain('G or');
  });

  it('says what an assist risks', () => {
    expect(card('assist')).toContain('50% more damage, one hit sends them off and you cannot Tag');
  });
});
