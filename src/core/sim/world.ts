import type { Aabb } from '../math/aabb';
import { createSimState, type SimState } from './state';

/** Default arena in px (legacy size depends on the window; this is a fixed stand-in). */
export const DEFAULT_ARENA: Aabb = { x: 0, y: 100, w: 1280, h: 620 };
/** Classic arena ending at the action bar (BAR_Y 640 of the view): used only with the `walkAboveActionBar` flag. */
export const CLASSIC_BAR_ARENA: Aabb = { x: 0, y: 100, w: 1280, h: 540 };

export interface SimWorld {
  readonly state: SimState;
  /** Walkable area; leaving it counts as hitting a legacy `Solid` wall. */
  readonly arena: Aabb;
}

/** `arcade` allocates the Arcade state block (rulesetArcade on); Classic leaves it empty. `gems` adds the gem block, `weather` the weather block, `assist` the assist block (Arcade only). */
export function createWorld(matchSeed = 0, arena: Aabb = DEFAULT_ARENA, arcade = false, gems = false, weather = false, assist = false): SimWorld {
  return { state: createSimState(matchSeed, arcade, gems, weather, assist), arena };
}
