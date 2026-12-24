import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, SimEventKind, characterId, createMatch, step } from '@core/index';
import { P2_BINDINGS } from '../../game/input/local-two';
import { DEFAULT_BINDINGS, codeLabel, type Bindings, type GameAction } from '../../game/platform/input/bindings';
import { controlSections } from './help-controls';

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
