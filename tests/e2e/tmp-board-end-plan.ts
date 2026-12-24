// THROWAWAY (board-full-game-end-1224): the player's moves for the browser play. Deleted before the final commit.
import { legalMoves, type Move } from '../../src/core/board/board';
import { aiBoardMove } from '../../src/game/app/board-ai-turn';
import { enableDemoPowerPoints } from '../../src/game/app/board-demo-points';
import { newBoardRun, playMove, serializeBoardRun, type BoardRun } from '../../src/game/app/board-run';

export { aiBoardMove, enableDemoPowerPoints, newBoardRun, playMove, serializeBoardRun };

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Hunt: take a contest (on the Nexus first), else step next to the nearest enemy, never onto the Nexus. Quiet: stay as far from the enemy as possible. */
export function playerMove(run: BoardRun, style: 'hunt' | 'quiet'): Move {
  const all = legalMoves(run.state);
  const enemies = run.state.pieces.filter((p) => p.side === 1);
  const dist = (m: Move): number => Math.min(...enemies.map((e) => cheb(m.x, m.y, e.x, e.y)));
  const offNexus = all.filter((m) => !(m.x === 4 && m.y === 4));
  const tie = (a: Move, b: Move): number => a.pieceId - b.pieceId || a.x - b.x || a.y - b.y;
  if (style === 'hunt') {
    const fights = all.filter((m) => m.targetId !== -1);
    const first = fights.find((m) => m.x === 4 && m.y === 4) ?? fights[0];
    return first ?? ([...offNexus].sort((a, b) => dist(a) - dist(b) || tie(a, b))[0] as Move);
  }
  const steps = offNexus.filter((m) => m.targetId === -1);
  return [...steps].sort((a, b) => dist(b) - dist(a) || tie(a, b))[0] as Move;
}

/** Offline rehearsal: the player wins every contest except the first one the computer starts. */
export function rehearse(run: BoardRun, style: 'hunt' | 'quiet'): { moves: number; fights: number; lost: number } {
  let moves = 0;
  let fights = 0;
  let lost = 0;
  while (run.state.endedBy === null && moves < 400) {
    const mine = run.state.turn === 0;
    const m = mine ? playerMove(run, style) : (aiBoardMove(run) as Move);
    let attackerWins = true;
    if (m.targetId !== -1) {
      fights++;
      if (!mine && lost === 0) lost++;
      else attackerWins = mine;
    }
    playMove(run, m, attackerWins);
    moves++;
  }
  return { moves, fights, lost };
}
