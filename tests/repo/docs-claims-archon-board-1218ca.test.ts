import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';
import { BOARD_ROSTER, BOARD_SIZE, MAX_PER_ELEMENT, MAX_ROUNDS, TEAM_SIZE, bandOf } from '../../src/core/board/board';

const DOC = join(ROOT, 'docs/design/archon-board.md');
const doc = readFileSync(DOC, 'utf8');

describe('docs/design/archon-board.md claims', () => {
  it('9 by 9 grid, five bands with 32, 24, 16, 8 and 1 squares', () => {
    expect(doc).toContain('9 by 9 squares');
    expect(BOARD_SIZE).toBe(9);
    const counts = new Map<string, number>();
    for (let x = 0; x < BOARD_SIZE; x++) for (let y = 0; y < BOARD_SIZE; y++) counts.set(bandOf(x, y), (counts.get(bandOf(x, y)) ?? 0) + 1);
    expect(doc).toContain('(32, 24, 16, 8, 1)');
    expect([counts.get('earth'), counts.get('water'), counts.get('air'), counts.get('fire'), counts.get('void')]).toEqual([32, 24, 16, 8, 1]);
    expect(bandOf(4, 4)).toBe('void');
  });

  it('draft: 8 heroes a side from 24, at most 2 per element, 6 per element exist', () => {
    expect(doc).toContain('Eight heroes a side from the 24');
    expect(TEAM_SIZE).toBe(8);
    expect(MAX_PER_ELEMENT).toBe(2);
    expect(BOARD_ROSTER.length).toBe(24);
    for (const el of ['fire', 'water', 'air', 'earth']) expect(BOARD_ROSTER.filter((h) => h.element === el).length, el).toBe(6);
  });

  it('round cap is 40 (the doc verdict) and the cursor repeat is 250 ms', () => {
    expect(doc).toContain('cap the game at 40 rounds');
    expect(MAX_ROUNDS).toBe(40);
    expect(doc).toContain('repeat after 250 ms');
    // read as text: tests/repo may import only allowlisted DOM-free src/game modules (no-dom-imports-in-tests)
    expect(readFileSync(join(ROOT, 'src/game/app/board-keys.ts'), 'utf8')).toContain('export const REPEAT_MS = 250;');
  });

  it('cited source files and linked ideas exist', () => {
    for (const p of ['src/game/a11y/announcer.ts', 'src/game/app/tour-model.ts', 'tools/sim/board-paper.ts', 'src/core/board/board.ts']) {
      expect(existsSync(join(ROOT, p)), p).toBe(true);
    }
    const links = [...doc.matchAll(/\]\((\.\.\/[^)#]+)(?:#[^)]*)?\)/g)].map((m) => m[1] ?? '');
    expect(links.length).toBeGreaterThan(5);
    for (const l of links) expect(existsSync(join(dirname(DOC), l)), l).toBe(true);
  });

  it('status says slices A to H are built and only I (online turns) is open', () => {
    expect(doc).toMatch(/slices A to H are built/);
    const rows = doc.split('\n').filter((l) => /^\| [A-I] \|/.test(l));
    expect(rows.length).toBe(9);
    expect(rows.filter((r) => /\| open \|$/.test(r)).map((r) => r.slice(2, 3))).toEqual(['I']);
  });
});
