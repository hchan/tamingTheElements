import {
  BOARD_ROSTER, BOARD_SIZE, MAX_PER_ELEMENT, MAX_ROUNDS, NEXUS, NEXUS_HOLD_TURNS, ROUNDS_TO_WIN, TEAM_SIZE, bandOf, powerPointsFor, reachOf,
} from '@core/index';
import { codeLabel } from '../../game/platform/input/bindings';
import { el } from '../dom';

/**
 * The Board section of Help, loaded as its own chunk (its numbers live in core parts the menu entry chunk does not carry).
 * It describes what core/board and game/app/board-* play. The heal amounts, the winner's cost and the power point reach bonus
 * are not exported by core, so the copy gives no figure for them.
 */
export function helpBoardBody(): Node[] {
  const reaches = BOARD_ROSTER.map((h) => reachOf(h.speed));
  // Ring r, walking in from the middle of the left edge to the Nexus.
  const rings = Array.from({ length: NEXUS }, (_, r) => bandOf(r, NEXUS));
  // The count and the elements are the same for every seed.
  const points = powerPointsFor(1);
  const pointRings = [...new Set(points.map((p) => p.element))];
  const count = String(points.length);
  const groups: readonly (readonly [string, readonly string[]])[] = [
    ['Start', [
      'Tick Board on Versus, then press Start. You need not pick heroes.',
      `Each side gets ${String(TEAM_SIZE)} random heroes, ${String(MAX_PER_ELEMENT)} of each element, on a ${String(BOARD_SIZE)} by ${String(BOARD_SIZE)} board.`,
      'You are player one and move first. The computer is player two.',
    ]],
    ['Moving', [
      `Each turn, move one hero ${String(Math.min(...reaches))} to ${String(Math.max(...reaches))} squares, by its speed. Diagonals count.`,
      'You cannot walk through heroes. Move onto an enemy to start a contest.',
      `Rings from the edge in: ${rings.join(', ')}. The centre is the Nexus.`,
    ]],
    ['Contests', [
      `A contest is a real fight that you play. Win ${String(ROUNDS_TO_WIN)} rounds to take it.`,
      'Both heroes start the fight at full health.',
      'The ring of the square picks the arena. A fight for the Nexus can be in any arena.',
      'A drawn fight goes to the hero with more health left; if level, to the defender.',
      'The winner keeps the square and the loser leaves the board.',
      'The winner loses some board health, more for a tougher foe, but cannot be knocked out.',
      'Board health does not weaken you in fights. It counts if the round limit is reached.',
      'Give up from the pause menu and you lose that contest.',
    ]],
    ['Healing and power points', [
      'At the start of your turn, heroes on a ring of their own element heal a little.',
      `${count} power points sit on the ${pointRings.slice(0, -1).join(', ')} and ${pointRings.at(-1) ?? ''} rings. Stand on one to hold it.`,
      'Each fire or air point you hold as your turn starts lets all your heroes move farther.',
      'A water point you hold heals the hero on it as your turn starts.',
      `Holding all ${count} does not win the game.`,
    ]],
    ['How a game ends', [
      'A side with no heroes left loses.',
      `Win with a hero on the Nexus at the end of ${String(NEXUS_HOLD_TURNS)} of your turns in a row. So can the computer.`,
      `After ${String(MAX_ROUNDS)} rounds (one turn each), more total board health wins. Level is a draw.`,
      'If you give up on your turn, the computer wins at once.',
      'A result card then offers a new game or the menu.',
    ]],
    ['Board controls', [
      `Arrows or ${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(codeLabel).join('')} move the cursor; two keys at once move it diagonally.`,
      'Enter or Space picks a hero, then the square to move to.',
      'To change your pick, press Enter or Space on another of your heroes.',
      'R shows or hides how far the hero under the cursor can move.',
      'Backspace (gamepad: Back) asks to give up the whole game; press it again to do it.',
      'Gamepad: left stick or D-pad moves, A picks, B drops the pick, Y shows reach.',
      'Esc drops a picked hero. With none picked it leaves the Board, and the game is kept.',
      'Gamepad: Start also leaves, once no hero is picked.',
      'Start the Board again to carry on.',
    ]],
  ];
  return groups.flatMap(([head, lines]) => {
    const ul = el('ul', 'helpSteps');
    for (const t of lines) ul.append(el('li', undefined, t));
    return [el('h3', undefined, head), ul];
  });
}
