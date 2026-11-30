import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import { arcadeHeroScale } from '../views/hero-scale';
import { WINDUP_TICKS } from './tour-match';

/**
 * Tour stage 1 wind-up cue (ideas/in-progress/tour-opening-telegraph.md): a warm pulse ring around the foe for the
 * WINDUP_TICKS before its opening rush walks. View only; it reads the rush agent's counter and draws one Graphics.
 */
export const WINDUP_NAME = 'tour-windup';
/** Over the characters (0), under the aim arrow (4). */
export const WINDUP_DEPTH = 3;
const COLOUR = 0xff7a2e;
const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;

/** Ring look for `left` wind-up ticks remaining: alpha rises to a peak mid-way then drops; the radius shrinks (a gathering ring). Zero left: hidden. */
export function windupLook(left: number, reduced = false): { alpha: number; radius: number } {
  if (left <= 0) return { alpha: 0, radius: 0 };
  const t = Math.min(1, left / WINDUP_TICKS); // 1 at the start, towards 0 at the rush
  return { alpha: reduced ? 0.7 : 0.25 + 0.65 * (1 - t), radius: reduced ? 60 : 40 + 50 * t };
}

/** Mounts the cue in the Arena `scene` for the foe `rush` drives; removes itself on shutdown. */
export function mountWindupCue(scene: Phaser.Scene, view: RenderView, alpha: () => number, windupLeft: () => number, reduced: () => boolean, onStart?: () => void): void {
  const g = scene.add.graphics().setName(WINDUP_NAME).setDepth(WINDUP_DEPTH).setVisible(false);
  const pos = { x: 0, y: 0, shown: false };
  const visit = (c: RenderCharacter): void => {
    if (pos.shown || c.team !== 1 || (c.flags & BENCHED_OR_DEAD) !== 0) return;
    const k = arcadeHeroScale(c.h);
    const a = alpha();
    pos.shown = true;
    pos.x = c.px + (c.x - c.px) * a + c.w / 2;
    pos.y = c.py + (c.y - c.py) * a + c.h - (c.h * k) / 2;
  };
  let prev = 0;
  const draw = (): void => {
    const left = windupLeft();
    if (left > 0 && prev === 0) onStart?.(); // the wind-up began this frame: one cue
    prev = left;
    const look = windupLook(left, reduced());
    pos.shown = false;
    if (look.alpha > 0) view.forEachCharacter(visit);
    g.clear().setVisible(pos.shown);
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      const hook = (window as { __TTE__?: { windup?: { visible: boolean; radius: number; alpha: number } } }).__TTE__;
      if (hook) hook.windup = { visible: pos.shown, radius: look.radius, alpha: look.alpha }; // test builds only: e2e reads the ring
    }
    if (!(pos.shown as boolean)) return;
    g.lineStyle(5, COLOUR, look.alpha).strokeCircle(pos.x, pos.y, look.radius);
    g.fillStyle(COLOUR, look.alpha * 0.25).fillCircle(pos.x, pos.y, look.radius);
  };
  scene.events.on('postupdate', draw);
  const off = (): void => {
    scene.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    g.destroy();
  };
  scene.events.once('shutdown', off);
  scene.events.once('destroy', off);
}
