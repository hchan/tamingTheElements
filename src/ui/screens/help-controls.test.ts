import { describe, expect, it } from 'vitest';
import { ASSIST_ENABLED } from '@core/menu-index';
import { DEFAULT_BINDINGS, bindSteal } from '../../game/platform/input/bindings';
import { padBind, type PadOverrides } from '../../game/platform/input/pad-bindings';
import { FORBIDDEN_WORDS_SUBSTRING_RE as BANNED } from '../forbidden-words-testkit';
import { controlSections, gamepadRows, player1Rows } from './help-controls';


describe('help controls', () => {
  it('lists the default Player 1 keys including Trap, Dash, Guard, Weather, Charge, Super, Tag', () => {
    const rows = Object.fromEntries(player1Rows(DEFAULT_BINDINGS).map((r) => [r.action, r.keys]));
    expect(rows['Trap']).toBe('Z or 3');
    expect(rows['Dash']).toBe('E or 7');
    expect(rows['Guard (hold)']).toBe('Q or 6');
    expect(rows['Weather']).toBe('R or 4');
    expect(rows['Charge']).toBe('H or 8');
    expect(rows['Super']).toBe('X or 5');
    expect(rows['Tag']).toBe('9');
    expect(rows['Snag (some heroes)']).toBe('C');
  });
  it('the Gamepad table has a Run Away / Run Towards row, without banned words (QA r109)', () => {
    for (const title of ['Gamepad']) {
      const rows = controlSections(DEFAULT_BINDINGS).find((s) => s.title === title)?.rows ?? [];
      const row = rows.find((r) => r.action === 'Run Away / Run Towards');
      expect(row?.action, title).toBe('Run Away / Run Towards');
      expect(`${row?.action ?? ''} ${row?.keys ?? ''}`).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
  it('shows rebinds', () => {
    const rows = player1Rows(bindSteal(DEFAULT_BINDINGS, 'trap', 0, 'KeyP'));
    expect(rows.find((r) => r.action === 'Trap')?.keys).toBe('P or 3');
  });
  it('has the four input sections (no phone Touch table) and never shows forbidden words', () => {
    for (const magic of [false, true]) {
      const sections = controlSections(DEFAULT_BINDINGS, false, magic);
      expect(sections).toHaveLength(magic ? 5 : 4); // Magic adds its own table
      expect(sections.map((s) => s.title)).not.toContain('Touch');
      const text = sections.flatMap((s) => [s.title, ...s.rows.flatMap((r) => [r.action, r.keys])]).join(' | ');
      expect(text).not.toMatch(BANNED);
    }
  });
});

/** The live default: the right stick is the partner call against the computer, so Tag 2 says so. */
const STICK_CALLS = '. Not against the computer: there the stick calls your partner';

describe('help gamepad rows follow rebinds', () => {
  const by = (o: PadOverrides): Record<string, string> => Object.fromEntries(gamepadRows(o).map((r) => [r.action, r.keys]));
  it('shows the default buttons, with Snag on the two attacks and Tag 2 on the right stick plus Tag', () => {
    const r = by({});
    expect(r['Attack']).toBe('A');
    expect(r['Snag (some heroes)']).toBe("A or B, whichever attack is your hero's Snag");
    expect(r['Tag']).toBe('Left bumper');
    expect(r['Tag 2']).toBe(`Left bumper while the right stick is held to any side${STICK_CALLS}`);
    expect(r['Move']).toBe('Left stick or d-pad');
  });
  it('says the Bench Heal chord by default, not a button pads lack, and follows a rebind', () => {
    expect(by({})['Bench Heal']).toBe('With a partner, hold Down and press Element');
    expect(by(padBind({}, 'benchHeal', 20).overrides)['Bench Heal']).toBe('Button 20');
  });
  it('shows a rebound button', () => {
    expect(by(padBind({}, 'weather', 20).overrides)['Weather']).toBe('Button 20');
    expect(by(padBind({}, 'primary', 2).overrides)['Attack']).toBe('X');
    expect(by(padBind({}, 'primary', 2).overrides)['Weather']).toBe('A');
  });
  it('a rebound attack moves Snag with it, and a rebound Dash moves only Dash', () => {
    expect(by(padBind({}, 'primary', 20).overrides)['Snag (some heroes)']).toMatch(/^Button 20 or B,/);
    const dash = by(padBind({}, 'swap2', 21).overrides);
    expect(dash['Dash']).toBe('Button 21');
    expect(dash['Tag 2']).toBe(`Left bumper while the right stick is held to any side${STICK_CALLS}`);
    expect(by(padBind({}, 'swap1', 20).overrides)['Tag 2']).toBe(`Button 20 while the right stick is held to any side${STICK_CALLS}`);
  });
  it('with assists off, Tag 2 does not mention the partner call', () => {
    const rows = Object.fromEntries(gamepadRows({}, false).map((r) => [r.action, r.keys]));
    expect(rows['Tag 2']).toBe('Left bumper while the right stick is held to any side');
  });
});

describe('help Move row with an unbound direction', () => {
  it('names the unbound direction instead of leaving a blank gap', () => {
    const move = player1Rows({ ...DEFAULT_BINDINGS, left: [] }).find((r) => r.action.startsWith('Move'))?.keys ?? '';
    expect(move).not.toContain(', ,');
    expect(move).toContain('unbound');
  });
  it('names the Assist key and the right-stick flick only when assists are on', () => {
    const rowsOf = (on: boolean, title: string) => controlSections(DEFAULT_BINDINGS, on).find((s) => s.title === title)?.rows ?? [];
    expect(rowsOf(false, 'Keyboard, Player 1').some((r) => r.action === 'Assist')).toBe(false);
    expect(rowsOf(false, 'Gamepad').some((r) => r.action === 'Assist')).toBe(false);
    expect(rowsOf(true, 'Keyboard, Player 1').find((r) => r.action === 'Assist')?.keys).toBe('G');
    expect(rowsOf(true, 'Gamepad').find((r) => r.action === 'Assist')?.keys).toMatch(/right stick/i);
    // Default build: assists are live.
    expect(ASSIST_ENABLED).toBe(true);
    expect(controlSections(DEFAULT_BINDINGS)).toEqual(controlSections(DEFAULT_BINDINGS, true));
  });
  it('leaves the Assist key out when a binding claims G', () => {
    const b = bindSteal(DEFAULT_BINDINGS, 'trap', 0, 'KeyG');
    expect(controlSections(b, true).find((s) => s.title === 'Keyboard, Player 1')?.rows.some((r) => r.action === 'Assist')).toBe(false);
  });
});
