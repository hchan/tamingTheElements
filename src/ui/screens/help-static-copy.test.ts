import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { GAMEPAD_ROWS, SYSTEM_ROWS, controlSections, gamepadNote } from './help-controls';
import { PRACTICE_COPY, ARENA_PATCH_INTRO, ARENA_SHAPES, KEY_WORDS, MODES_COPY } from './help-guide';

describe('help static copy and tables', () => {
  it('gamepad rows are non-empty with unique actions and keys', () => {
    expect(GAMEPAD_ROWS.map((r) => r.action)).toEqual([
      'Move', 'Attack', 'Second attack', 'Snag (some heroes)', 'Dash', 'Guard (hold)', 'Weather', 'Charge', 'Super',
      'Trap', 'Element', 'Cleanse', 'Bench Heal', 'Partner Cleanse', 'Tag', 'Tag 2', 'Run Away / Run Towards', 'Pause',
    ]);
    expect(GAMEPAD_ROWS[0]).toEqual({ action: 'Move', keys: 'Left stick or d-pad' });
    for (const rows of [GAMEPAD_ROWS, SYSTEM_ROWS]) {
      expect(new Set(rows.map((r) => r.action)).size).toBe(rows.length);
      for (const r of rows) {
        expect(r.action.trim()).not.toBe('');
        expect(r.keys.trim()).not.toBe('');
      }
    }
  });

  it('gamepad rows cover move, attack and pause', () => {
    const actions = GAMEPAD_ROWS.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['Move', 'Attack', 'Pause']));
  });

  it('system rows list the global shortcuts', () => {
    expect(SYSTEM_ROWS.map((r) => r.action)).toEqual(['Pause (in a fight)', 'Mute (in a fight)', 'Fullscreen (in a fight or on the Board)', 'Back (menus)', 'Gamepad in menus']);
    expect(controlSections(DEFAULT_BINDINGS).map((s) => s.title)).not.toContain('Anywhere');
  });

  it('KEY_WORDS gives every symbol key a non-empty single-char key and a word', () => {
    for (const [k, w] of Object.entries(KEY_WORDS)) {
      expect(k).toHaveLength(1);
      expect(w.trim()).not.toBe('');
    }
    expect(KEY_WORDS['-']).toBe('minus');
  });

  it('MODES_COPY uses player-facing menu words and avoids banned ones', () => {
    const text = MODES_COPY.join(' ');
    for (const w of ['World Tour', 'Versus', 'Online']) expect(text).toContain(w);
    expect(text).not.toMatch(/\b(Classic|Arcade|ruleset|Capture)\b/);
  });

  it('practice and gamepad copy avoid banned words', () => {
    expect(`${PRACTICE_COPY} ${gamepadNote({})}`).not.toMatch(/\b(Classic|Arcade|ruleset|Capture)\b/i);
    expect(PRACTICE_COPY.startsWith('Practice')).toBe(true);
  });

  it('arena copy names all five elements and ends the intro with a colon', () => {
    for (const w of ['Fire', 'water', 'earth', 'air', 'Eternal Void']) expect(ARENA_SHAPES).toContain(w);
    expect(ARENA_PATCH_INTRO.endsWith(':')).toBe(true);
  });
});
