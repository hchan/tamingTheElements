import { MAGIC_ENABLED } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { padBind } from '../../game/platform/input/pad-bindings';
import { GAMEPAD_ROWS, MAGIC_ROWS, P2_KEYS, PAD_SHARED_NOTES, SYSTEM_ROWS, controlSections, gamepadRows, player1Rows } from './help-controls';

describe('help controls (more)', () => {
  it('pins the full default Player 1 table, order and chips', () => {
    const rows = player1Rows(DEFAULT_BINDINGS);
    expect(rows.map((r) => r.action)).toEqual([
      'Move (up, left, down, right)',
      'Attack',
      'Second attack',
      'Snag (some heroes)',
      'Dash',
      'Guard (hold)',
      'Weather',
      'Charge',
      'Super',
      'Trap',
      'Element',
      'Cleanse',
      'Bench Heal',
      'Partner Cleanse',
      'Run Away / Run Towards',
      'Tag',
      'Tag 2',
    ]);
    expect(rows[0]?.keys).toBe('Up or W, Left or A, Down or S, Right or D');
    expect(rows[0]?.chips).toBeUndefined();
    expect(rows[1]).toEqual({ action: 'Attack', keys: '1 or Space', chips: ['1', 'Space'] });
    expect(rows[2]?.keys).toBe('2 or Enter');
    expect(rows[10]?.keys).toBe('V or -');
    expect(rows[11]?.keys).toBe('=');
    expect(rows[12]?.keys).toBe('[');
    expect(rows[16]?.keys).toBe('0');
  });

  it('names Tab beside the Run key only for Run', () => {
    const rows = player1Rows(DEFAULT_BINDINGS);
    const run = rows.find((r) => r.action === 'Run Away / Run Towards');
    expect(run?.keys).toBe('` or Tab');
    expect(run?.chips).toEqual(['`', 'Tab']);
    expect(rows.filter((r) => r.keys.includes('Tab')).length).toBe(1);
    const unbound = player1Rows({ ...DEFAULT_BINDINGS, run: [] }).find((r) => r.action === 'Run Away / Run Towards');
    expect(unbound?.keys).toBe('Tab');
    expect(unbound?.chips).toEqual(['Tab']);
  });

  it('shows "unbound" for an empty non-Run action and keeps its chips empty', () => {
    const row = player1Rows({ ...DEFAULT_BINDINGS, trap: [] }).find((r) => r.action === 'Trap');
    expect(row?.keys).toBe('unbound');
    expect(row?.chips).toEqual([]);
  });

  it('joins an unbound direction as the word unbound inside Move', () => {
    const move = player1Rows({ ...DEFAULT_BINDINGS, up: [] })[0]?.keys;
    expect(move).toBe('unbound, Left or A, Down or S, Right or D');
  });

  it('pins Player 2 keys', () => {
    expect(P2_KEYS).toHaveLength(16);
    expect(P2_KEYS[0]).toEqual({ action: 'Move', keys: 'I J K L' });
    const keyed = P2_KEYS.filter((r) => r.action !== 'Partner Cleanse');
    expect(keyed.slice(1).every((r) => r.chips?.length === 1 && r.chips[0] === r.keys)).toBe(true);
    expect(keyed.map((r) => r.keys).join('')).toBe('I J K LUOYNTGBM;\']/.,');
    expect(P2_KEYS.map((r) => r.action).slice(-3)).toEqual(['Run Away / Run Towards', 'Tag', 'Tag 2']);
  });

  it('pins shortcuts', () => {
    expect(SYSTEM_ROWS).toEqual([
      { action: 'Pause (in a fight)', keys: 'Shift-P' },
      { action: 'Mute (in a fight)', keys: 'Ctrl-M' },
      { action: 'Fullscreen', keys: 'F' },
      { action: 'Back (menus)', keys: 'Escape' },
    ]);
  });

  it('orders the sections and wires the shared rows', () => {
    for (const magic of [false, true]) {
      const s = controlSections(DEFAULT_BINDINGS, false, magic);
      expect(s.map((x) => x.title)).toEqual([
        'Keyboard, Player 1',
        'Keyboard, Player 2 (two players on one keyboard)',
        'Gamepad',
        'Shortcuts',
        ...(magic ? ['Magic'] : []),
      ]);
      expect(s[0]?.rows).toEqual(player1Rows(DEFAULT_BINDINGS));
      expect(s[1]?.rows).toBe(P2_KEYS);
      expect(s[2]?.rows).toEqual(GAMEPAD_ROWS);
      expect(s[3]?.rows).toBe(SYSTEM_ROWS);
      expect(s[4]?.rows).toBe(magic ? MAGIC_ROWS : undefined);
    }
    // The default follows the live switch.
    expect(controlSections(DEFAULT_BINDINGS)).toEqual(controlSections(DEFAULT_BINDINGS, false, MAGIC_ENABLED));
  });

  it('appends Assist as the last row of each table when on, only when G is free', () => {
    const on = controlSections(DEFAULT_BINDINGS, true);
    expect(on[0]?.rows.at(-1)).toEqual({ action: 'Assist', keys: 'G', chips: ['G'] });
    expect(on[0]?.rows.length).toBe(18);
    expect(on[2]?.rows.at(-1)).toEqual({ action: 'Assist', keys: 'Flick the right stick' });
    expect(on[2]?.rows.length).toBe(19);
    // G taken by any action (here a movement action) hides the keyboard row but not the pad row.
    const taken = controlSections({ ...DEFAULT_BINDINGS, up: ['KeyG'] }, true);
    expect(taken[0]?.rows.some((r) => r.action === 'Assist')).toBe(false);
    expect(taken[2]?.rows.some((r) => r.action === 'Assist')).toBe(true);
  });
});

describe('help gamepad rows (more)', () => {
  it('pins the full default pad table', () => {
    expect(GAMEPAD_ROWS.map((r) => `${r.action}=${r.keys}`)).toEqual([
      'Move=Left stick or d-pad',
      'Attack=A',
      'Second attack=B',
      'Snag (some heroes)=Y (with a partner this button is Trap)',
      'Dash=Right bumper (the same button as Tag 2; Tag 2 is for one-hero matches)',
      'Guard (hold)=Left trigger',
      'Weather=X',
      'Charge=Press the right stick',
      'Super=Right trigger',
      'Trap=Y (the same button as Snag; Snag is for one-hero matches)',
      'Element=Press the left stick',
      'Cleanse=Back',
      'Bench Heal=Button 17',
      'Partner Cleanse=With a partner, hold Down and press Cleanse',
      'Tag=Left bumper',
      'Tag 2=Right bumper (with a partner this button is Dash)',
      'Run Away / Run Towards=Home (the guide button)',
      'Pause=Start',
    ]);
  });

  it('puts words on every named standard-mapping button', () => {
    const words = [4, 5, 6, 7, 8, 10, 11, 16].map(
      (b) => gamepadRows(padBind({}, 'weather', b).overrides).find((r) => r.action === 'Weather')?.keys,
    );
    expect(words).toEqual([
      'Left bumper',
      'Right bumper',
      'Left trigger',
      'Right trigger',
      'Back',
      'Press the left stick',
      'Press the right stick',
      'Home (the guide button)',
    ]);
  });

  it('switches the Move row on any single moved direction and lists all four in order', () => {
    for (const dir of ['up', 'down', 'left', 'right']) {
      const move = gamepadRows(padBind({}, dir, 20).overrides)[0]?.keys ?? '';
      expect(move, dir).toMatch(/^Left stick or /);
      expect(move, dir).toContain('Button 20');
      expect(move.split(', ')).toHaveLength(4);
    }
    const up = gamepadRows(padBind({}, 'right', 20).overrides)[0]?.keys;
    expect(up).toBe('Left stick or D-pad Up, D-pad Down, D-pad Left, Button 20');
  });

  it('leaves the Move row on the default wording when nothing moved', () => {
    expect(gamepadRows({})[0]?.keys).toBe('Left stick or d-pad');
  });

  it('only the four shared rows carry a note, with the pinned wording', () => {
    expect(Object.keys(PAD_SHARED_NOTES).sort()).toEqual(['Dash', 'Snag (some heroes)', 'Tag 2', 'Trap']);
    for (const r of GAMEPAD_ROWS) {
      const note = PAD_SHARED_NOTES[r.action];
      expect(r.keys.endsWith(note === undefined ? '\u0000' : ` (${note})`), r.action).toBe(note !== undefined);
    }
  });

  it('shows the magic lines only with magic on', () => {
    const titles = (on?: boolean): string[] => controlSections(DEFAULT_BINDINGS, false, on).map((x) => x.title);
    expect(titles().includes('Magic')).toBe(MAGIC_ENABLED);
    expect(titles(false)).not.toContain('Magic');
    const magic = controlSections(DEFAULT_BINDINGS, false, true).find((x) => x.title === 'Magic');
    expect(magic?.rows.map((r) => r.action)).toEqual(['Magic orbs', 'Freeze', 'Ember', 'Gale', 'Stoneskin', 'Cleanse', 'Partner Cleanse', 'Bench Heal']);
    expect(magic?.rows[0]?.keys).toBe('Spells cost magic orbs. Orbs refill slowly during a fight.');
    expect(JSON.stringify(MAGIC_ROWS)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
