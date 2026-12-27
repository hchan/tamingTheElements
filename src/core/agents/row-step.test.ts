import { describe, expect, it } from 'vitest';
import { Cmd, NO_COMMAND } from '../sim/commands';
import type { ObservationView, RockView } from './agent';
import { rowStep } from './row-step';
import { fighter, view } from './scripted-ai/arcade-test-kit';

// Idea team-ai-walks-into-rock-1227. Fighters are 80 x 80; the foe is 250 px below the hero unless said otherwise.
const ROCK: RockView = { x: 400, y: 350, w: 140, h: 140 };
const at = (x: number, y: number, rocks: readonly RockView[], oppY = y + 250): ObservationView =>
  view({ rocks }, 0, fighter(x, y), fighter(700, oppY));

/** The command without any rock rule: what both team bots sent before. */
const plain = (v: ObservationView): number => {
  const dy = (v.opponent?.y ?? 0) - (v.self?.y ?? 0);
  return Math.abs(dy) <= (v.opponent?.h ?? 0) / 2 ? NO_COMMAND : dy > 0 ? Cmd.down : Cmd.up;
};

describe('team bot row step', () => {
  it('is the old step when no rock is in the way', () => {
    // Beside, far above and far below the rock; [320, 266] touches its column edge without overlapping it.
    for (const rocks of [[], [ROCK]]) {
      for (const [x, y] of [[100, 100], [600, 300], [320, 266], [540, 266], [420, 100], [420, 600]] as const) {
        for (const oppY of [y + 100, y - 100, y + 40, y - 40, y + 41]) {
          const v = at(x, y, rocks, oppY);
          expect(rowStep(v), `${String(x)},${String(y)} to ${String(oppY)} rocks ${String(rocks.length)}`).toBe(plain(v));
        }
      }
    }
    // No Arcade view (Classic): no rocks.
    expect(rowStep(view(undefined, 0, fighter(420, 266), fighter(700, 500)))).toBe(Cmd.down);
  });

  it('walks round the nearer side of a rock, left on a tie, going down or up', () => {
    expect(rowStep(at(350, 266, [ROCK]))).toBe(Cmd.left);
    expect(rowStep(at(520, 266, [ROCK]))).toBe(Cmd.right);
    expect(rowStep(at(430, 266, [ROCK]))).toBe(Cmd.left);
    expect(rowStep(at(520, 494, [ROCK], 100))).toBe(Cmd.right);
  });

  it('takes the other side when the arena edge or a second rock closes the nearer one', () => {
    const edge: RockView = { x: 20, y: 350, w: 140, h: 140 };
    expect(rowStep(at(30, 266, [edge]))).toBe(Cmd.right);
    const beside: RockView = { x: 280, y: 270, w: 60, h: 60 };
    expect(rowStep(at(350, 266, [ROCK, beside]))).toBe(Cmd.right);
  });

  it('treats two rocks with a gap too narrow to pass as one, so it never turns back between them', () => {
    // Free columns: x = 320 (left of both) and x = 720 (right of both), so the choice flips once, at the middle.
    const pair = [ROCK, { x: 580, y: 350, w: 140, h: 140 }];
    for (let x = 324; x < 720; x += 4) expect(rowStep(at(x, 266, pair)), String(x)).toBe(x <= 520 ? Cmd.left : Cmd.right);
  });

  it('sends nothing when neither side is open', () => {
    expect(rowStep(at(350, 266, [{ x: 0, y: 350, w: 4000, h: 40 }]))).toBe(NO_COMMAND);
  });

  it('lets a hero already inside a rock walk out as before', () => {
    expect(rowStep(at(430, 300, [ROCK]))).toBe(Cmd.down);
  });
});
