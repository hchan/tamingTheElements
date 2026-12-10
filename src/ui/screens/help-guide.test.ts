import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/index';
import { DEFAULT_BINDINGS, codeLabel } from '../../game/platform/input/bindings';
import { CC_DR_RESET_TICKS } from '../../game/platform/cc-dr-window';
import { LESSONS, PICKER_STEPS, actionBarKeys } from './help-guide';

describe('help guide data', () => {
  it('lesson text has no phone or touch wording (owner dropped phone work)', () => {
    expect(LESSONS.map((l) => l.text).join(' ')).not.toMatch(/phone|\btap\b|circle|touch/i);
  });
  it('has a Run lesson naming Run Away and Run Towards', () => {
    const run = LESSONS.find((l) => l.title === 'Run');
    expect(run?.text).toMatch(/Run Away/);
    expect(run?.text).toMatch(/Run Towards/);
  });

  it('the action bar is 1-9, 0, -, = in order with the default bindings', () => {
    expect(actionBarKeys(DEFAULT_BINDINGS).map((k) => k.key)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '`']);
    expect(actionBarKeys(DEFAULT_BINDINGS).map((k) => k.name)).toEqual([
      'Attack', 'Second attack', 'Tag', 'Tag 2', 'Charge', 'Weather', 'Dash', 'Guard', 'Super', 'Trap', 'Element', 'Cleanse', 'Run',
    ]);
  });

  it('Help labels carry both default keys, derived from the bindings defaults', () => {
    const bar = actionBarKeys(DEFAULT_BINDINGS);
    for (const [name, action] of [['Charge', 'charge'], ['Super', 'super'], ['Dash', 'dash']] as const) {
      const [letter, digit] = DEFAULT_BINDINGS[action];
      const k = bar.find((b) => b.name === name);
      expect([k?.alt, k?.key]).toEqual([codeLabel(letter ?? ''), codeLabel(digit ?? '')]);
    }
    expect(bar.find((b) => b.name === 'Attack')?.alt).toBeUndefined();
    // a changed default changes the label
    const moved = actionBarKeys({ ...DEFAULT_BINDINGS, charge: ['KeyJ', 'Digit5'] });
    expect(moved.find((b) => b.name === 'Charge')?.alt).toBe('J');
  });

  it('a rebind that drops the digit shows the first key; an empty binding shows unbound', () => {
    const keys = actionBarKeys({ ...DEFAULT_BINDINGS, dash: ['KeyV'], guard: [] });
    expect(keys.find((k) => k.name === 'Dash')?.key).toBe('V');
    expect(keys.find((k) => k.name === 'Guard')?.key).toBe('unbound');
  });

  it('has a Sky lesson naming the SKY badge and the cast taking over', () => {
    const sky = LESSONS.find((l) => l.title === 'Sky');
    expect(sky?.text).toMatch(/SKY badge/);
    expect(sky?.text).toMatch(/Weather cast/);
  });

  it('has a Changing sky lesson saying weather changes during a fight', () => {
    const t = LESSONS.find((l) => l.title === 'Changing sky');
    expect(t?.text).toMatch(/changes during a fight/);
    expect(t?.text).toMatch(/SKY badge/);
  });

  it('covers every lesson the idea names and the picker remove paths, without banned words', () => {
    const titles = LESSONS.map((l) => l.title).join(' ');
    for (const w of ['Move', 'Attack', 'Dash', 'Guard', 'Charge', 'Weather', 'Super', 'Tag']) expect(titles).toContain(w);
    const picker = PICKER_STEPS.join(' ');
    expect(picker).toMatch(/x button/);
    expect(picker).toMatch(/Delete/);
    expect(picker).toMatch(/Drag/);
    expect(picker).toMatch(/gamepad/);
    expect(`${titles} ${LESSONS.map((l) => l.text).join(' ')} ${picker}`).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('has a repeat-stun lesson with HALF, IMMUNE and the reset seconds from the tracker constant', () => {
    const t = LESSONS.find((l) => l.title === 'Repeat stuns');
    expect(t?.text).toMatch(/\bHALF\b/);
    expect(t?.text).toMatch(/\bIMMUNE\b/);
    expect(t?.text).toContain(`about ${String(CC_DR_RESET_TICKS / (1000 / TICK_MS))} s`);
  });
});
