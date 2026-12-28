import type Phaser from 'phaser';
import { CALL_TICKS, FLASH_TICKS, GLINT_ALPHA, barFlashRect, callFit, callPose, dashes, pillFrame, flashPose, type Bar } from './tag-fx';
import { TAG_OUT_TICKS, tagOutPose } from './tag-out-fx';
import { PILL_BAR_H, PILL_W, tagPill } from './slim-hud';
import { HUD_EDGE_DIM, HUD_INK } from './hud-math';
import { LOGICAL_WIDTH, resolutionOf } from '../boot/viewport';
import { TINT_FILL } from '../views/character-view-parts';

/** Draw helpers of the Arcade tag view (split out of tag-view.ts, no behaviour change). */

export const HUD_DEPTH = 103;
/** Muted ochre (was bright 0xffd23f): the active-bar frame, the ready bar and the KO ring. */
export const GOLD = 0xb39653;
const ASH = 0xcfc4a8;
/** Least gap between the call's text and the left or right screen edge, in Hud px. */
export const CALL_MARGIN = 16;
export interface HudBox { x: number; y: number; w: number; h: number }

/** Outgoing-hero ghost: a FILL-tinted clone of its drawn sprite (`img`), from `x`, `y`, `h` tall. */
export type Out = { img: Phaser.GameObjects.Image; x: number; y: number; h: number };
export type Flash = { x: number; y: number; h: number; team: number; from: number; ko: boolean; out?: Out };

const GHOST_TINT = 0xcfe3ff;

/** Pose the clone like the hero's drawn sprite `src` (texture, frame, facing, scale, spot), tinted and just behind it. */
export function cloneOf(scene: Phaser.Scene, src: Phaser.GameObjects.Image, h: number): Out {
  const img = scene.add.image(src.x, src.y, src.texture.key, src.frame.name).setOrigin(src.originX, src.originY).setFlipX(src.flipX)
    .setScale(src.scaleX, src.scaleY).setRotation(src.rotation).setDepth(src.depth - 0.1).setTint(GHOST_TINT).setTintMode(TINT_FILL).setAlpha(0);
  return { img, x: src.x, y: src.y, h };
}

/** Draws the live entrance flashes (rings, washes, rim light) and drops the expired ones. */
export function drawFlashes(fx: Phaser.GameObjects.Graphics, flashes: Flash[], now: number, reduced: boolean): void {
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    if (!f) continue;
    const t = now - f.from;
    if (t >= FLASH_TICKS && t >= TAG_OUT_TICKS) {
      f.out?.img.destroy();
      flashes.splice(i, 1);
      continue;
    }
    if (f.out) {
      // Tag-out stinger: the outgoing hero's tinted clone slides towards the arena centre and fades.
      const g = tagOutPose(t, f.out.h, f.team === 1 ? -1 : 1, reduced);
      f.out.img.setPosition(f.out.x + g.dx, f.out.y).setAlpha(g.alpha);
    }
    if (t >= FLASH_TICKS) continue;
    const p = flashPose(t, f.h, reduced);
    // One clean burst: a faint wash that never hides the fighter (it enters under it), and a single ring in pale light
    // (ochre after a KO). No speed lines: the fighter's own tag-in pose already carries the motion.
    const color = f.ko ? GOLD : 0xf1e8cf;
    fx.fillStyle(color, p.core * 0.3).fillCircle(f.x, f.y, f.h * 0.5);
    fx.lineStyle(3, color, p.alpha * 0.9).strokeCircle(f.x, f.y, p.ring);
    // Rim light: a steady pale halo hugging the hero for the first ticks so a dark sprite on lava still reads (QA r32).
    // qa-r33: for about 0.5 s a soft pale wash also lifts the hero's body off a same-coloured floor (steady, fading, so fine under reduced motion).
    if (t < 25) {
      const pulse = 1 - t / 25;
      fx.fillStyle(0xfff4dc, 0.3 * pulse).fillEllipse(f.x, f.y, f.h * 0.8, f.h * 1.05);
    }
    if (t < 14) {
      const rim = 1 - t / 14;
      fx.lineStyle(6, color, 0.35 * rim).strokeCircle(f.x, f.y, f.h * 0.52);
      fx.lineStyle(2, 0xffffff, 0.8 * rim).strokeCircle(f.x, f.y, f.h * 0.5);
    }
  }
}

/** A bold, stroked Hud text at `px` (empty, depth HUD_DEPTH). */
export function hudText(scene: Phaser.Scene, px: number, stroke: number): Phaser.GameObjects.Text {
  return scene.add
    .text(0, 0, '', {
      fontSize: `${String(Math.round(px))}px`, fontStyle: 'bold', color: '#ffffff', stroke: '#000000', strokeThickness: stroke,
      resolution: resolutionOf(scene),
    })
    .setDepth(HUD_DEPTH);
}

/** The active hero's bar frame: white in high contrast, else a dark rim under a thin ochre line (an inlaid edge, not a yellow outline). */
export function drawActiveFrame(g: Phaser.GameObjects.Graphics, main: Bar, highContrast: boolean): void {
  const frame = [main.minX - 2, main.y - 11, main.maxX - main.minX + 4, 22] as const;
  if (highContrast) g.lineStyle(3, 0xffffff, 1).strokeRect(...frame);
  else {
    g.lineStyle(3, HUD_INK, 0.85).strokeRect(...frame);
    g.lineStyle(1, GOLD, 0.9).strokeRect(...frame);
  }
}

/** The swap lands on the HUD too: a bone rim hugging the incoming hero's bar frame and a glint stripe sweeping across it (WP-HF2: no wash over the fill; the frame never grows). */
export function drawBarFlash(g: Phaser.GameObjects.Graphics, team: number, pose: { wash: number; color: number; width: number; rim: number; glintX: number; glintW: number }, rectOut: HudBox): void {
  const r = barFlashRect(team, rectOut);
  if (pose.wash > 0) g.fillStyle(0xffffff, pose.wash).fillRect(r.x, r.y, r.w, r.h);
  if (pose.glintW > 0) g.fillStyle(pose.color, GLINT_ALPHA).fillRect(r.x + pose.glintX, r.y, pose.glintW, r.h);
  g.lineStyle(pose.width, pose.color, pose.rim).strokeRect(r.x, r.y, r.w, r.h);
}

/** The tag slot: a framed pill round the word and the cooldown bar (dashed while it fills, solid gold, white in high contrast, when ready). A `held` tag (refused for now) is never lit. */
export function drawTagPill(g: Phaser.GameObjects.Graphics, team: number, fill: number, highContrast: boolean, held = false): void {
  const ready = fill >= 1 && !held;
  const pill = tagPill(team);
  const bx = pill.x;
  const tagY = pill.barY;
  const pf = pillFrame(team);
  g.fillStyle(HUD_INK, 0.6).fillRect(pf.x, pf.y, pf.w, pf.h);
  g.lineStyle(highContrast ? 2 : 1, highContrast ? 0xffffff : ready ? GOLD : HUD_EDGE_DIM, 0.9).strokeRect(pf.x, pf.y, pf.w, pf.h);
  g.fillStyle(HUD_INK, 0.75).fillRect(bx, tagY, PILL_W, PILL_BAR_H);
  if (ready) g.fillStyle(highContrast ? 0xffffff : GOLD, 0.85).fillRect(bx, tagY, PILL_W, PILL_BAR_H);
  else {
    g.lineStyle(PILL_BAR_H, highContrast ? 0xffffff : ASH, highContrast ? 0.9 : 0.6);
    for (const [x0, x1] of dashes(bx, bx + fill * PILL_W, [5, 3])) g.lineBetween(x0, tagY + PILL_BAR_H / 2, x1, tagY + PILL_BAR_H / 2);
  }
  g.lineStyle(highContrast ? 2 : 1, highContrast ? 0xffffff : HUD_EDGE_DIM, 1).strokeRect(bx, tagY, PILL_W, PILL_BAR_H);
}

/** Keeps the whole call on screen (at its live scale, so the entrance pop-in is covered too): a long name near either edge slides in. */
export function clampCall(call: Phaser.GameObjects.Text): void {
  const room = LOGICAL_WIDTH - 2 * CALL_MARGIN;
  if (call.displayWidth > room) call.setScale(call.scaleX * (room / call.displayWidth));
  const half = call.displayWidth / 2;
  call.x = Math.max(CALL_MARGIN + half, Math.min(LOGICAL_WIDTH - CALL_MARGIN - half, call.x));
}

/** Publishes the call's rect (w 0 when gone) so damage numbers keep clear of it. */
export function publishCallRect(rect: HudBox, call: Phaser.GameObjects.Text | undefined): void {
  if (call?.visible) {
    rect.x = call.x - call.displayWidth / 2;
    rect.y = call.y - call.displayHeight / 2;
    rect.w = call.displayWidth;
    rect.h = call.displayHeight;
  } else rect.w = 0;
}

/** The chevron that points down at the entering hero's head (hx, hy); gold after a KO. */
export function drawChevron(fx: Phaser.GameObjects.Graphics, hx: number, hy: number, ko: boolean): void {
  fx.fillStyle(0x000000, 0.6).fillTriangle(hx - 16, hy - 24, hx + 16, hy - 24, hx, hy - 4);
  fx.fillStyle(ko ? GOLD : 0xffffff, 1).fillTriangle(hx - 12, hy - 22, hx + 12, hy - 22, hx, hy - 8);
}

/** The call's fade/scale for its age: parked invisible while held, hidden once over. */
export function poseCall(call: Phaser.GameObjects.Text, age: number, held: boolean, reduced: boolean, ko: boolean): void {
  if (held) {
    call.setAlpha(0).setScale(callFit(call.width, callPose(0, reduced, ko).scale, ko));
    return;
  }
  const pose = callPose(age, reduced, ko);
  if (age >= CALL_TICKS) call.setVisible(false);
  else call.setScale(callFit(call.width, pose.scale, ko)).setAlpha(pose.alpha);
}

