import type { ActionBarView } from '../hud/action-bar-view';
import type { CharacterView } from '../views/character-view';
import type { ProjectileView } from '../views/projectile-view';
import type { EntityViewPool } from '../views/entity-view-pool';
import type { Backdrop } from '../views/backdrop';
import type { StageAmbient } from '../fx/stage-ambient-view';
import type { MotionSmoother } from '../fx/ability-motion-view';

/** Destroys the parts of the arena scene that own display objects (the caller then clears its own fields). */
export interface ArenaTeardownParts {
  readonly actionBars: readonly (ActionBarView | undefined)[];
  readonly backdrop: Backdrop | undefined;
  readonly ambient: StageAmbient | undefined;
  readonly pool: EntityViewPool<CharacterView> | undefined;
  readonly projPool: EntityViewPool<ProjectileView> | undefined;
  readonly motion: MotionSmoother | undefined;
}

/** Drops the test hook's arena entries (statically removed from production builds). */
export function removeProbeHook(): void {
  if (!(import.meta.env.DEV || import.meta.env.MODE === 'test')) return;
  const hook = window.__TTE__;
  if (!hook) return;
  delete hook.arena;
  delete hook.scene;
  delete hook.release;
}

export function destroyArenaParts(p: ArenaTeardownParts): void {
  for (const bar of p.actionBars) bar?.destroy();
  p.backdrop?.destroy();
  p.ambient?.destroy();
  p.pool?.forEachView((v) => { v.destroy(); });
  p.pool?.clear();
  p.projPool?.forEachView((v) => { v.destroy(); });
  p.projPool?.clear();
  p.motion?.clear();
}
