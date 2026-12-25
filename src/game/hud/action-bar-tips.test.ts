import { describe, expect, it } from 'vitest';
import { Cmd, RUN_AWAY_NAME, RUN_TOWARDS_NAME } from '@core/index';
import { MAGIC_ORB, MAGIC_SPELLS, MagicSpell } from '@core/lazy-index';
import { COMMON_EFFECT, HERO_EFFECT } from '../platform/ability-text';
import { elementalNote, slotTip, trapNote } from './action-bar-tips';
import { SNAG_SPRITE } from './action-bar-types';

describe('trapNote', () => {
  const t = { readyTick: 100, count: 1, max: 3 };
  it('shows whole seconds left, rounded up, while cooling', () => {
    expect(trapNote(0, t)).toBe('Trap 2s');
    expect(trapNote(51, t)).toBe('Trap 1s');
    expect(trapNote(99, t)).toBe('Trap 1s');
  });
  it('shows the live count once ready', () => {
    expect(trapNote(100, t)).toBe('Trap 1/3');
    expect(trapNote(100, { ...t, count: 0 })).toBe('Trap 0/3');
  });
  it('says full at or over the cap and honours a custom name', () => {
    expect(trapNote(200, { ...t, count: 3 }, 'Mine')).toBe('Mine full');
    expect(trapNote(200, { ...t, count: 4 })).toBe('Trap full');
  });
});

describe('elementalNote', () => {
  const e = { name: 'Blaze', readyTick: 200, activeUntil: 100 };
  it('says "on" while the buff runs, even if still cooling', () => {
    expect(elementalNote(0, e)).toBe('Blaze on');
    expect(elementalNote(99, e)).toBe('Blaze on');
  });
  it('shows whole seconds left while cooling after the buff', () => {
    expect(elementalNote(100, e)).toBe('Blaze 2s');
    expect(elementalNote(199, e)).toBe('Blaze 1s');
  });
  it('shows the bare name when ready', () => {
    expect(elementalNote(200, e)).toBe('Blaze');
  });
});

describe('slotTip', () => {
  it('ends a grab ability tip with the grab line, and leaves a non-grab tip plain', () => {
    const grab = slotTip({ kind: 'ability', cmd: Cmd.secondary, sprite: 'wyrmCoil' });
    expect(grab.text).toBe(`${HERO_EFFECT.secondary}\nGrab: beats Guard, throws the foe 160 px`);
    expect(slotTip({ kind: 'ability', cmd: Cmd.secondary, sprite: 'emberBite' }).text).toBe(HERO_EFFECT.secondary);
  });
  it('names Snag by sprite, and the capture slot', () => {
    expect(slotTip({ kind: 'ability', cmd: Cmd.primary, sprite: SNAG_SPRITE })).toEqual({ title: 'Snag', text: COMMON_EFFECT.snag });
    expect(slotTip({ kind: 'capture', cmd: Cmd.primary })).toEqual({ title: 'Snag', text: COMMON_EFFECT.snag });
  });
  it('falls back to Attack / Special for an unnamed ability sprite', () => {
    expect(slotTip({ kind: 'ability', cmd: Cmd.primary, sprite: '' })).toEqual({ title: 'Attack', text: HERO_EFFECT.primary });
    expect(slotTip({ kind: 'ability', cmd: Cmd.secondary, sprite: '' })).toEqual({ title: 'Special', text: HERO_EFFECT.secondary });
  });
  it('uses the common effect text for the plain kinds', () => {
    expect(slotTip({ kind: 'swap', cmd: 0 })).toEqual({ title: 'Tag', text: COMMON_EFFECT.tag });
    expect(slotTip({ kind: 'super', cmd: 0 })).toEqual({ title: 'Super', text: COMMON_EFFECT.super });
    expect(slotTip({ kind: 'guard', cmd: 0 })).toEqual({ title: 'Guard', text: COMMON_EFFECT.guard });
    expect(slotTip({ kind: 'dash', cmd: 0 })).toEqual({ title: 'Dash', text: COMMON_EFFECT.dash });
    // Help's sentence points at its weather cards; a fight has none.
    expect(slotTip({ kind: 'weather', cmd: 0 })).toEqual({ title: 'Weather', text: 'Needs a full weather charge. Calls the weather of your element for the whole stage.' });
    expect(COMMON_EFFECT.weather).toContain('See the weather cards below.');
    expect(slotTip({ kind: 'charge', cmd: 0 })).toEqual({ title: 'Charge', text: COMMON_EFFECT.charge });
    expect(slotTip({ kind: 'cleanse', cmd: 0 })).toEqual({ title: 'Cleanse', text: COMMON_EFFECT.cleanse });
  });
  it('gives trap and elemental slots a non-empty title and text', () => {
    for (const element of [undefined, 0, 1, 2, 3, 4]) {
      const tip = slotTip({ kind: 'trap', cmd: 0, element });
      expect(tip.title).not.toBe('');
      expect(tip.text).not.toBe('');
    }
    for (const element of [1, 2, 3, 4]) {
      const tip = slotTip({ kind: 'elemental', cmd: 0, element });
      expect(tip.title).not.toBe('');
      expect(tip.text).not.toBe('');
    }
  });
  it('elemental slot with element 0 falls back to a non-empty title', () => {
    expect(slotTip({ kind: 'elemental', cmd: 0, element: 0 }).title).not.toBe('');
    expect(slotTip({ kind: 'elemental', cmd: 0 }).title).not.toBe('');
  });
  it('trap falls back to the generic Trap name and text without an element', () => {
    expect(slotTip({ kind: 'trap', cmd: 0 })).toEqual({ title: 'Trap', text: COMMON_EFFECT.trap });
  });
  it('run slot: Run Away by default or true, Run Towards only when false', () => {
    expect(slotTip({ kind: 'run', cmd: 0 }).title).toBe(RUN_AWAY_NAME);
    expect(slotTip({ kind: 'run', cmd: 0, runAway: true }).title).toBe(RUN_AWAY_NAME);
    expect(slotTip({ kind: 'run', cmd: 0, runAway: false }).title).toBe(RUN_TOWARDS_NAME);
  });
});

describe('slotTip orb cost', () => {
  const words = (spell: MagicSpell): string => {
    const n = MAGIC_SPELLS[spell].cost / MAGIC_ORB;
    return ` Costs ${String(n)} ${n === 1 ? 'orb' : 'orbs'} of magic.`;
  };
  it('adds the cost of the spell the box casts, with magic on only', () => {
    const spells = [MagicSpell.Ember, MagicSpell.Freeze, MagicSpell.Stoneskin, MagicSpell.Gale];
    spells.forEach((spell, i) => {
      const s = { kind: 'elemental', cmd: 0, element: i + 1 } as const;
      expect(slotTip(s, true).text.endsWith(words(spell))).toBe(true);
      expect(slotTip(s).text).not.toMatch(/of magic/);
    });
    expect(slotTip({ kind: 'cleanse', cmd: 0 }, true).text).toBe(`${COMMON_EFFECT.cleanse}${words(MagicSpell.Cleanse)}`);
    expect(slotTip({ kind: 'cleanse', cmd: 0 }).text).toBe(COMMON_EFFECT.cleanse);
    expect(slotTip({ kind: 'dash', cmd: 0 }, true).text).toBe(COMMON_EFFECT.dash);
  });
});
