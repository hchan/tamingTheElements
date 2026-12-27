import { describe, expect, it } from 'vitest';
import { TICK_MS, TRAP_TEAM_MAX } from '@core/index';
import {
  ELEMENTAL_ARMOR_PM,
  ELEMENTAL_DAMAGE_PM,
  ELEMENTAL_NAMES,
  ELEMENTAL_SPEED_PM,
  ELEMENTAL_TICKS,
  GUARD_CHIP_PM,
} from '@core/lazy-index';
import { FREEZE_ROOT_TICKS, elementalShown } from './cleanse-info';
import { COMMON_EFFECT, elementalEffect, elementalTitle, secs } from './ability-text';

describe('ability text', () => {
  it('secs rounds ticks to one decimal at 50 Hz', () => {
    expect(secs(50)).toBe('1 s');
    expect(secs(75)).toBe('1.5 s');
    expect(secs(500)).toBe('10 s');
    expect(secs(1000 / TICK_MS)).toBe('1 s');
    expect(secs(1)).toBe('0 s');
  });

  it('elementalShown renames only Cleanse', () => {
    expect(elementalShown('Cleanse')).toBe('Tidecall');
    expect(elementalShown('Blaze')).toBe('Blaze');
  });

  it('elementalTitle goes through the display rename and falls back for unknown kinds', () => {
    expect(elementalTitle(99)).toBe('Element');
    for (let k = 0; k < ELEMENTAL_NAMES.length; k++) {
      expect(elementalTitle(k)).toBe(elementalShown(ELEMENTAL_NAMES[k] ?? 'Element'));
    }
    expect(ELEMENTAL_NAMES.map((_, k) => elementalTitle(k))).not.toContain('Cleanse');
  });

  it('elementalEffect gives a distinct timed line per buff element and a cleanse line for water', () => {
    const lines = (['fire', 'earth', 'air'] as const).map((e) => elementalEffect(e));
    expect(new Set(lines).size).toBe(3);
    for (const l of lines) expect(l).toMatch(/^\d+% .* for [\d.]+ s\.$/);
    expect(elementalEffect('water')).toBe('Instantly ends your roots and slows.');
  });

  it('common effect texts have no unfilled placeholders', () => {
    for (const t of Object.values(COMMON_EFFECT)) {
      expect(t).not.toMatch(/undefined|NaN|\[object/);
      expect(t.length).toBeGreaterThan(10);
    }
  });

  it('elementalEffect states each buff with its own percent, direction and duration', () => {
    const pct = (pm: number): string => `${String(Math.abs(Math.round((pm - 1000) / 10)))}%`;
    const t = secs(ELEMENTAL_TICKS);
    expect(elementalEffect('fire')).toBe(`${pct(ELEMENTAL_DAMAGE_PM)} more damage dealt for ${t}.`);
    expect(elementalEffect('earth')).toBe(`${pct(ELEMENTAL_ARMOR_PM)} less damage taken for ${t}.`);
    expect(elementalEffect('air')).toBe(`${pct(ELEMENTAL_SPEED_PM)} faster walking for ${t}.`);
  });

  it('secs divides by the 50 Hz tick rate and keeps one decimal', () => {
    expect(secs(25)).toBe('0.5 s');
    expect(secs(13)).toBe('0.3 s');
    expect(secs(124)).toBe('2.5 s');
  });

  it('common effects quote the core numbers', () => {
    expect(COMMON_EFFECT.guard).toContain(`${String(GUARD_CHIP_PM / 10)}% still chips`);
  });

  it('the Trap card line is true for every hero: the team cap, and the signature traps that need an empty field', () => {
    expect(COMMON_EFFECT.trap).toContain(`A team can have up to ${String(TRAP_TEAM_MAX)} out at once.`);
    expect(COMMON_EFFECT.trap).toContain('Grave Tusks, Lava Crack, Stone Shell and Mote Swarm can only be used when none is out.');
    expect(COMMON_EFFECT.trap).not.toMatch(/steps near|times out|per team|classic|arcade|ruleset|capture/i);
  });
});

describe('water element with the withMagic flag', () => {
  it('is titled Freeze with magic on and Tidecall with magic off; other elements do not change', () => {
    expect(elementalTitle(2)).toBe('Tidecall');
    expect(elementalTitle(2, false)).toBe('Tidecall');
    expect(elementalTitle(2, true)).toBe('Freeze');
    for (const k of [1, 3, 4]) expect(elementalTitle(k, true)).toBe(elementalTitle(k));
    for (const e of ['fire', 'earth', 'air'] as const) expect(elementalEffect(e, true)).toBe(elementalEffect(e));
  });

  it('describes the root with its duration in player words', () => {
    expect(elementalEffect('water', false)).toBe('Instantly ends your roots and slows.');
    const text = elementalEffect('water', true);
    expect(text).toContain(`for ${secs(FREEZE_ROOT_TICKS)}`);
    expect(text).toContain('Roots a nearby foe');
    expect(text).not.toMatch(/tidecall|slows|classic|arcade|ruleset|capture/i);
  });
});

describe('a void hero\'s element with the withMagic flag', () => {
  it('is titled Remove and says what it does, in player words', () => {
    expect(elementalTitle(5, true)).toBe('Remove');
    const text = elementalEffect('void', true);
    expect(text).toContain('Destroys the nearest enemy trap in reach');
    expect(text).not.toMatch(/roots|slows|classic|arcade|ruleset|capture/i);
  });
});
