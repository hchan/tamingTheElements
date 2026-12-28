import { GEM_T, GEM_TEAM_BASE, GemT, EntityFlag } from '@core/index';
import { GEM_POWERUPS } from '../app/gem-powerups';
import { gemElementOfStage } from '../hud/gem-taken-view';
import { giantRing } from './gem-giant-ring';
import { GEM_COLORS, type GemElement } from './gem-shapes';

/**
 * Giant gem buff ring in the view (G4 Giant ring slice, ideas/done/element-gems-g4.md). Pure mapping from the sim gem block
 * (read-only, `GemT.active` kind plus one and `GemT.until`) plus the visible fighters to ring circles in the gem element colour;
 * gem-view.ts draws them. Geometry is gem-giant-ring.ts (steady, tick-independent under reduced motion).
 */
export interface GiantRingFighter {
  readonly team: number;
  readonly element: string;
  readonly flags: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface GiantRingSpot {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
  readonly color: number;
}

/** The ring circles to draw: one per live, on-field fighter of the stage's element whose team has the Giant buff running at game tick `clock`. */
export function giantRingSpots(gems: Int32Array | undefined, stage: number, clock: number, fighters: readonly GiantRingFighter[], reducedMotion: boolean): GiantRingSpot[] {
  const element: GemElement | undefined = gemElementOfStage(stage);
  if (gems === undefined || element === undefined) return [];
  const out: GiantRingSpot[] = [];
  for (const f of fighters) {
    if ((f.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) continue;
    if (f.element !== element) continue; // a tag can put in a partner the power-up does nothing for
    const base = GEM_TEAM_BASE + f.team * GEM_T;
    if (base + GEM_T > gems.length) continue;
    const kind = (gems[base + GemT.active] ?? 0) - 1;
    if (GEM_POWERUPS[element]?.[kind]?.id !== 'fire-giant') continue;
    const ring = giantRing(f.w, f.h, gems[base + GemT.until] ?? 0, clock, reducedMotion);
    if (ring === null) continue;
    out.push({ x: f.x + f.w / 2, y: f.y + f.h / 2, radius: ring.radius, alpha: ring.alpha, color: GEM_COLORS[element] });
  }
  return out;
}
