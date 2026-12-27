import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, SimEventKind, characterId, createMatch, step } from '@core/index';
import { P2_BINDINGS } from '../input/local-two';
import { DEFAULT_BINDINGS, codeLabel, type Bindings, type GameAction } from '../platform/input/bindings';
import { padButtonsFor } from '../input/gamepad';
import { PAD_ROWS, padBind, type PadOverrides } from '../platform/input/pad-bindings';
import { controlSections, gamepadNote, gamepadRows, padWords } from '@ui/screens/help-controls';

/** The controls tables against the keys the game binds and against what the two-button chord really does. */

/** Movement has one row of its own; Tag 3 is a fourth hero, which no menu can field. */
const NO_ROW_OF_ITS_OWN: readonly GameAction[] = ['up', 'down', 'left', 'right', 'slot5'];

const sections = controlSections(DEFAULT_BINDINGS);
const rowsOf = (start: string) => sections.find((s) => s.title.startsWith(start))?.rows ?? [];

describe('help controls list every live key', () => {
  it.each<[string, Bindings]>([['Keyboard, Player 1', DEFAULT_BINDINGS], ['Keyboard, Player 2', P2_BINDINGS]])('%s: each bound action has its key in the table', (title, bindings) => {
    const shown = new Set(rowsOf(title).flatMap((r) => r.chips ?? []));
    for (const [action, codes] of Object.entries(bindings) as [GameAction, readonly string[]][]) {
      if (NO_ROW_OF_ITS_OWN.includes(action)) continue;
      for (const code of codes) expect(shown.has(codeLabel(code)), `${action} ${code}`).toBe(true);
    }
  });

  it('every input table names the partner form of Cleanse, and it is what the sim does', () => {
    for (const title of ['Keyboard, Player 1', 'Keyboard, Player 2', 'Gamepad']) {
      const row = rowsOf(title).find((r) => r.action === 'Partner Cleanse');
      expect(row?.keys, title).toMatch(/hold Down and press Cleanse/);
    }
    const [one, two] = [{ character: characterId('fiara'), xp: 0 }, { character: characterId('treenoc'), xp: 0 }];
    const w = createMatch({
      simVersion: SIM_VERSION, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      chapter: 1, difficulty: 1, p1: [one, two], p2: [one, two],
    });
    for (let i = 0; i < 100; i++) step(w, [0, 0]);
    const events = step(w, [(Cmd.cleanse | Cmd.down), 0]);
    const cast = events.find((e) => e.kind === SimEventKind.cleanse);
    expect(cast?.['target']).not.toBe(cast?.sourceId);
    expect(cast?.['target']).toBeDefined();
  });
});

/** Help's gamepad words against the map a match really uses (the partner-game pad, every mode). */
describe('help gamepad table names only buttons that do that move (help-screens-truth-check-1224)', () => {
  const rebound = padBind(padBind(padBind({}, 'primary', 20).overrides, 'capture', 21).overrides, 'swap2', 22).overrides;
  const moves: readonly (readonly [string, number])[] = [
    ['Attack', Cmd.primary], ['Second attack', Cmd.secondary], ['Dash', Cmd.dash], ['Guard (hold)', Cmd.guard], ['Weather', Cmd.weather],
    ['Charge', Cmd.charge], ['Super', Cmd.super], ['Trap', Cmd.trap], ['Element', Cmd.elemental], ['Cleanse', Cmd.cleanse],
    ['Tag', Cmd.swap1], ['Run Away / Run Towards', Cmd.run],
  ];
  it.each<[string, PadOverrides]>([['default pad', {}], ['rebound pad', rebound]])('%s', (_name, o) => {
    const live = Object.entries(padButtonsFor(o, true));
    const wordsFor = (bit: number): string => padWords(Number(live.find(([, b]) => b === bit)?.[0] ?? -1));
    const rows = Object.fromEntries(gamepadRows(o).map((r) => [r.action, r.keys]));
    for (const [action, bit] of moves) expect(rows[action], action).toBe(wordsFor(bit));
    // Snag is one of the two attacks, never the Trap button; no button of its own tags the second partner.
    expect(rows['Snag (some heroes)']).toContain(`${wordsFor(Cmd.primary)} or ${wordsFor(Cmd.secondary)}`);
    expect(live.some(([, b]) => b === Cmd.swap2)).toBe(false);
    expect(rows['Tag 2']).toBe(`${wordsFor(Cmd.swap1)} while the right stick is held to any side. Not against the computer: there the stick calls your partner`);
    expect(gamepadNote(o)).toContain(`Attack is ${wordsFor(Cmd.primary)}, Dash is ${wordsFor(Cmd.dash)}.`);
  });
});

describe('the pad Settings rows are named for what the button does in a match (gamepad-third-hero-and-knockout-art-1224)', () => {
  it('names them Trap, Dash, Guard and Super, the same button Help gives, and says so after a rebind', () => {
    const help = Object.fromEntries(gamepadRows({}).map((r) => [r.action, r.keys]));
    const live = padButtonsFor({}, true);
    const named = [['Trap', Cmd.trap, 'Trap'], ['Dash', Cmd.dash, 'Dash'], ['Guard', Cmd.guard, 'Guard (hold)'], ['Super', Cmd.super, 'Super']] as const;
    for (const [label, bit, action] of named) {
      const button = PAD_ROWS.find((r) => r.label === label)?.def ?? -1;
      expect(live[button], label).toBe(bit);
      expect(help[action], label).toBe(padWords(button));
    }
    expect(PAD_ROWS.map((r) => r.label).join(', ')).not.toMatch(/Snag|Tag [234]|Swap/);
    expect(padBind({}, 'swap1', 3).swappedWith).toBe('Trap');
  });
});
