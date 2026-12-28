import { describe, expect, it } from 'vitest';

import { seedSfc32 } from '../rng/seed';
import { applyMove, attackerWinsByHealth, legalMoves, newBoard, passTurn } from './board';
import type { BoardState, Piece, Side } from './board';
import { chooseBoardMove } from './board-ai';
import type { BoardDifficulty } from './board-ai';

/** A whole board game between two levels, contests judged by health; `log` collects every move. */
function play(seed: number, levels: readonly [BoardDifficulty, BoardDifficulty], log: string[] = []): BoardState {
  const s = newBoard(seed);
  const rng = seedSfc32(seed, 'board-ai-hard-test');
  while (s.endedBy === null) {
    if (legalMoves(s).length === 0) {
      passTurn(s);
      continue;
    }
    const m = chooseBoardMove(s, rng, levels[s.turn]);
    log.push(`${String(m.pieceId)}:${String(m.x)}${String(m.y)}`);
    const byId = (id: number): Piece => s.pieces.find((p) => p.id === id) as Piece;
    applyMove(s, m, m.targetId === -1 || attackerWinsByHealth(byId(m.pieceId), byId(m.targetId)));
  }
  return s;
}

/** Games `level` wins out of `games`, taking each side in turn. */
function wins(level: BoardDifficulty, foe: BoardDifficulty, games: number): number {
  let n = 0;
  for (let seed = 1; seed <= games; seed++) {
    const side = (seed % 2) as Side;
    if (play(seed, side === 0 ? [level, foe] : [foe, level]).winner === side) n++;
  }
  return n;
}

/** FNV-1a over the move log: any change of an Easy or Normal choice, or of the numbers they draw, changes it. */
function fingerprint(levels: readonly [BoardDifficulty, BoardDifficulty]): number {
  const log: string[] = [];
  for (let seed = 1; seed <= 30; seed++) play(seed, levels, log);
  let h = 0x811c9dc5;
  for (const c of log.join(',')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h;
}

describe('Hard on the Board', () => {
  it('wins at least 60% of games against Normal', () => {
    expect(wins('hard', 'normal', 100)).toBeGreaterThanOrEqual(60);
  }, 240_000);

  it('leaves every Easy and Normal choice as it was', () => {
    expect(fingerprint(['normal', 'normal'])).toBe(1788287736);
    expect(fingerprint(['easy', 'normal'])).toBe(2248293658);
  }, 240_000);
});
