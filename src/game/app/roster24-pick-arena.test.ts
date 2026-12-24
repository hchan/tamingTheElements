import { describe, expect, it } from 'vitest';
import { CHARACTERS, CHARACTER_TEXT, createMatch, step, characterId } from '@core/index';
import { arcadeSetup } from './arcade-setup';
import { ARCADE_RACES } from './arcade-pick';
import type { ArcadePick } from './arcade-pick';

// Moved from tests/e2e/roster24-pick.spec.ts: a picked roster24 hero is offered under Your race and boots a match as the
// player's active hero (entity 0), with its display name, and 200 idle ticks run clean. The browser arena boot is page-level.
const HEROES: ReadonlyArray<readonly [string, string]> = [
  ['kindrel', 'Kindrel'],
  ['nykra', 'Nykra'],
  ['quarrak', 'Quarrak'],
  ['zephra', 'Zephra'],
];

describe.each(HEROES)('roster24 pick %s', (slug, name) => {
  it('is offered, boots as the player hero, and survives 200 ticks', () => {
    expect(ARCADE_RACES).toContain(characterId(slug));
    expect(CHARACTER_TEXT.get(characterId(slug))?.name).toBe(name);
    const pick: ArcadePick = { player: characterId(slug), enemy: characterId('fiara'), level: 'normal' };
    const w = createMatch(arcadeSetup(pick, 7));
    expect(CHARACTERS[w.state.defId[0] ?? -1]?.id).toBe(slug);
    expect(w.state.team[0]).toBe(0);
    for (let i = 0; i < 200; i++) step(w, [0, 0]);
    expect(w.state.hp[0]).toBeGreaterThan(0);
  });
});
