import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/index';
import { DEFAULT_BINDINGS, codeLabel } from '../../game/platform/input/bindings';
import { CC_DR_RESET_TICKS } from '../../game/platform/cc-dr-window';
import { KEY_WORDS, LESSONS, MODES_COPY, PICKER_STEPS, actionBarKeys } from './help-guide';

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
      'Attack', 'Second attack', 'Trap', 'Weather', 'Super', 'Guard', 'Dash', 'Charge', 'Tag', 'Tag 2', 'Element', 'Cleanse', 'Run',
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
    const moved = actionBarKeys({ ...DEFAULT_BINDINGS, charge: ['KeyJ', 'Digit8'] });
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
    expect(t?.text).toMatch(/Sky shifts mid-fight/);
    expect(t?.text).toMatch(/SKY badge/);
  });

  it('has a Venom, Bleed and Shock lesson naming the chip words, within 100 characters', () => {
    const t = LESSONS.find((l) => l.title === 'Venom, Bleed, Shock');
    expect(t?.text).toMatch(/\bVENOM\b.*\bBLEED\b.*\bSHOCK\b/);
    expect(t?.text.length).toBeLessThanOrEqual(100);
  });

  it('has a Burn and Mend lesson for the status chips, within 100 characters', () => {
    const t = LESSONS.find((l) => l.title === 'Burn and Mend');
    expect(t?.text).toMatch(/\bBURN\b.*over time.*rain shortens/);
    expect(t?.text).toMatch(/\bMEND\b.*heals over time/);
    expect(t?.text.length).toBeLessThanOrEqual(100);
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

  it('each box wears its own digit when that digit is bound beside another key (mutation-probe-ui-screens-1216)', () => {
    const digits: Record<string, string> = {
      Attack: 'Digit1', 'Second attack': 'Digit2', Trap: 'Digit3', Weather: 'Digit4', Super: 'Digit5', Guard: 'Digit6',
      Dash: 'Digit7', Charge: 'Digit8', Tag: 'Digit9', 'Tag 2': 'Digit0', Element: 'Minus', Cleanse: 'Equal', Run: 'Backquote',
    };
    const actions: Record<string, keyof typeof DEFAULT_BINDINGS> = {
      Attack: 'slot1', 'Second attack': 'slot2', Trap: 'trap', Weather: 'weather', Super: 'super', Guard: 'guard',
      Dash: 'dash', Charge: 'charge', Tag: 'slot3', 'Tag 2': 'slot4', Element: 'elemental', Cleanse: 'cleanse', Run: 'run',
    };
    const b = { ...DEFAULT_BINDINGS };
    for (const [name, a] of Object.entries(actions)) b[a] = ['KeyQ', digits[name] ?? ''];
    for (const k of actionBarKeys(b)) {
      expect([k.name, k.key, k.alt]).toEqual([k.name, codeLabel(digits[k.name] ?? ''), 'Q']);
    }
  });

  it('symbol keys read as words (mutation-probe-ui-screens-1216)', () => {
    expect(KEY_WORDS['-']).toBe('minus');
    expect(KEY_WORDS['=']).toBe('equals');
    expect(KEY_WORDS['`']).toBe('backquote');
    expect(KEY_WORDS['.']).toBe('full stop');
    expect(Object.keys(KEY_WORDS)).toHaveLength(10);
  });

  it('World Tour line mentions the Challenges button and its three modes (help-modes-tour-challenges)', () => {
    const tour = MODES_COPY.find((l) => l.startsWith('World Tour')) ?? '';
    for (const w of ['Challenges', 'Daily Challenge', 'Survival', 'Ladder']) expect(tour).toContain(w);
  });
});
