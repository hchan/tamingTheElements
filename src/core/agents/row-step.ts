import { arcadePlayfield } from '../data/arcade';
import { Cmd, type Command, NO_COMMAND } from '../sim/commands';
import type { ObservationView, RockView } from './agent';
import { ARCADE_AI_ROCK_STEP, hitsRock, sweptHits } from './scripted-ai/arcade-steer';

/**
 * The row step of a team bot (the app's `teamAgent` and the tools' `makeTeamAgent`), sent when the hero's own agent sends
 * nothing: up or down towards the opponent's row, or nothing once the two are level. It never presses into a rock
 * (`ArcadeView.rocks`): when the next step would, it walks sideways to the nearer column where that step is free (left
 * on a tie), and sends nothing when neither side can be reached inside the arena. A hero already inside a rock walks
 * out as it is. No memory and no draw: the column does not move while the hero walks to it, so it cannot turn back.
 */
export function rowStep(view: ObservationView): Command {
  const self = view.self;
  const opp = view.opponent;
  const dy = (opp?.y ?? 0) - (self?.y ?? 0);
  if (Math.abs(dy) <= (opp?.h ?? 0) / 2) return NO_COMMAND;
  const press = dy > 0 ? Cmd.down : Cmd.up;
  const rocks = view.arcade?.rocks ?? [];
  if (self === undefined || rocks.some((r) => hitsRock(r, self.x, self.y, self.w, self.h))) return press;
  const sy = dy > 0 ? ARCADE_AI_ROCK_STEP : -ARCADE_AI_ROCK_STEP;
  const blockerAt = (x: number): RockView | undefined => rocks.find((r) => sweptHits(r, x, self.y, self.w, self.h, 0, sy));
  if (blockerAt(self.x) === undefined) return press;
  const pf = arcadePlayfield();
  /** How far to walk (signed px) to the first column on that side where the row step is free; undefined when unreachable. */
  const detour = (side: -1 | 1): number | undefined => {
    let x = self.x;
    // Each rock can push the column once: it only moves one way, past the rock that blocked it.
    for (let r = blockerAt(x); r !== undefined; r = blockerAt(x)) x = side < 0 ? r.x - self.w : r.x + r.w;
    const dx = x - self.x;
    if (x < pf.x || x + self.w > pf.x + pf.w) return undefined;
    return rocks.some((r) => sweptHits(r, self.x, self.y, self.w, self.h, dx, 0)) ? undefined : dx;
  };
  const left = detour(-1);
  const right = detour(1);
  if (left !== undefined && (right === undefined || -left <= right)) return Cmd.left;
  return right === undefined ? NO_COMMAND : Cmd.right;
}
