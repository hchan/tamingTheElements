import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderProjectile, type RenderView } from '@core/index';

/**
 * Training hitbox viewer: outlines every live character box (hurtbox, green for team 0, red otherwise) and every
 * projectile or melee box (hitbox, yellow). View only: reads the RenderView, never touches the sim. One Graphics per
 * scene, cleared and redrawn each frame while `enabled()` is true.
 */

export const HITBOX_DEPTH = 6;
export const HITBOX_NAME = 'hitboxOverlay';
export const HURTBOX_COLOURS = [0x40ff60, 0xff4040] as const;
export const HITBOX_COLOUR = 0xffe020;
const HIDDEN = EntityFlag.benched | EntityFlag.dead;

export interface BoxRect {
  readonly kind: 'hurt' | 'hit';
  readonly team: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Every box to outline this frame, interpolated by `alpha` like the sprites. Pure; allocates only the result. */
export function hitboxRects(view: RenderView, alpha: number): BoxRect[] {
  const out: BoxRect[] = [];
  const lerp = (p: number, c: number): number => p + (c - p) * alpha;
  view.forEachCharacter((c: RenderCharacter) => {
    if ((c.flags & HIDDEN) !== 0) return;
    out.push({ kind: 'hurt', team: c.team, x: lerp(c.px, c.x), y: lerp(c.py, c.y), w: c.w, h: c.h });
  });
  const hit = (p: RenderProjectile): void => {
    out.push({ kind: 'hit', team: p.team, x: lerp(p.px, p.x), y: lerp(p.py, p.y), w: p.w, h: p.h });
  };
  view.forEachProjectile(hit);
  view.forEachProjectile(hit, true);
  return out;
}

const SCENE_SHUTDOWN = 8; // Phaser.Scenes.SHUTDOWN; DESTROYED is 9. Literal so this file stays a type-only Phaser import.

/** False once the scene was shut down or destroyed (`scene.add` is nulled): the mount arrives from a dynamic import, so a match restart can win the race. */
export function sceneIsLive(scene: Phaser.Scene): boolean {
  const status = (scene as { sys?: { settings?: { status?: number } } }).sys?.settings?.status;
  return !!(scene as { add?: unknown }).add && (status === undefined || status < SCENE_SHUTDOWN);
}

/** Mounts the overlay in `scene`; removes itself on shutdown. `enabled` is read every frame (the panel's toggle). */
export function mountHitboxOverlay(scene: Phaser.Scene, view: RenderView, alpha: () => number, enabled: () => boolean): void {
  if (!sceneIsLive(scene)) return;
  const g = scene.add.graphics().setName(HITBOX_NAME).setDepth(HITBOX_DEPTH).setVisible(false);
  const draw = (): void => {
    const on = enabled();
    g.setVisible(on).clear();
    if (!on) return;
    for (const r of hitboxRects(view, alpha())) {
      g.lineStyle(2, r.kind === 'hit' ? HITBOX_COLOUR : (HURTBOX_COLOURS[r.team] ?? HURTBOX_COLOURS[1]), 1);
      g.strokeRect(r.x, r.y, r.w, r.h);
    }
  };
  scene.events.on('postupdate', draw);
  const off = (): void => {
    scene.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    g.destroy();
  };
  scene.events.once('shutdown', off);
  scene.events.once('destroy', off);
}
