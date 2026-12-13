import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';

// README and GAME-DESIGN must state the real roster size (24 playable heroes; the boss and the Dummy are the void entries).
const playable = String(CHARACTERS.filter((c) => c.element !== 'void').length);
const entries = String(CHARACTERS.length);

describe('roster count in docs', () => {
  it('README states the playable hero count', () => {
    expect(readFileSync('README.md', 'utf8')).toContain(`**${playable} playable`);
  });
  it('GAME-DESIGN states the entry and playable counts', () => {
    expect(readFileSync('docs/GAME-DESIGN.md', 'utf8')).toContain(`${entries} entries: ${playable} playable`);
  });
});
