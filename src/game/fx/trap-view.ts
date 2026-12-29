import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { EntityFlag, LEECH_OWNER, MAW_OWNER, CHIME_OWNER, SLIME_OWNER, TRAP_BOX_PX, TRAP_MOMENT_HOLD, TRAP_MOMENT_STRIDE, TRAP_VIEW_STRIDE, TrapKind, TrapMoment, URCHIN_OWNER, arcadePlayfield, type RenderView, type SimEvent } from '@core/index';
import { clampSpanX } from '../views/hero-scale';
import { resolutionOf } from '../boot/viewport';
import { localSideOf, localTwoOf, teamFor } from '../platform/local-side';
import { mute } from './grim-fx';
import { TRAP_DECAL_R, paintTrap } from './trap-paint';
import { slimeBurstLatched } from './bloat-slime-paint';
import { mountTrapLifePips } from './trap-life-pips';
import { mountSwarmEnds } from './mote-swarm-end';
import { TRAP_COLORS, TRAP_DECAL_HALF_PX, labelX, trapAlpha, trapLabel, trapPhase, trapRangeDashes, trapReachPx } from './trap-fx';

/**
 * Phaser side of the Arcade trap marker (WP 39b). The Arena mounts it in every Arcade match (a lazy chunk, so Classic never
 * downloads it) and it draws each live trap of `RenderArcade.traps`: an element-coloured square (the trap's box) inside an
 * outline of its trigger range, with its words above ("Fire Bomb (arming)"). Reduced motion stops the blink. One Graphics
 * plus one Text per trap slot, made on first use and reused; one `postupdate` listener, removed with the scene.
 */
const DEPTH = -0.6;

/** The trap that vanished on its moment (bite, burst, douse, ring 2), drawn for the hold at its last position: trigger pose, or the melt for a douse. */
function paintGhost(g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, moment: number, left: number, x: number, y: number, tick: number, reduced: boolean): void {
  const owner = moment === TrapMoment.bite ? MAW_OWNER : moment === TrapMoment.ring2 ? CHIME_OWNER : URCHIN_OWNER;
  const kind = moment === TrapMoment.ring2 ? TrapKind.gust : TrapKind.spike;
  if (moment !== TrapMoment.bite && moment !== TrapMoment.burst && moment !== TrapMoment.douse && moment !== TrapMoment.ring2) return;
  const phase = trapPhase(0, 0, tick, reduced);
  const douse = moment === TrapMoment.douse;
  const urgency = douse && !reduced ? Math.max(0.05, 1 - left / TRAP_MOMENT_HOLD) : phase.urgency;
  paintTrap(g, glow, kind, x, y, { ...phase, urgency }, 1, TRAP_COLORS[kind] ?? 0xffffff, undefined, owner, !douse);
}
/** Above the fighters: a latched Brine Leech is on its host's legs, not on the floor under them. */
const RIDER_DEPTH = 1.9;
/** How far above its host's feet a latched leech sits, px. */
const RIDER_LIFT_PX = 14;

/** Top-left of a trap box centred on the legs of the fighter in play on the other team from `team` (undefined: none). */
function legsOfFoe(view: RenderView, team: number): { x: number; y: number } | undefined {
  let at: { x: number; y: number } | undefined;
  view.forEachCharacter((c) => {
    if (c.team === team || (c.flags & (EntityFlag.dead | EntityFlag.benched)) !== 0) return;
    at ??= { x: c.x + c.w / 2 - TRAP_BOX_PX / 2, y: c.y + c.h - RIDER_LIFT_PX - TRAP_BOX_PX / 2 };
  });
  return at;
}
const LABEL_PX = 15;
/** The Mote Swarm's arming words lie where the motes and other overlays do, so they get a backing, above the swarm's front layer. */
const SWARM_LABEL_DEPTH = 2.05;
const SWARM_BACKING = '#0a0806e6';

function backLabel(t: Phaser.GameObjects.Text, backed: boolean): void {
  t.setBackgroundColor(backed ? SWARM_BACKING : '').setPadding(backed ? 8 : 0, backed ? 3 : 0).setDepth(backed ? SWARM_LABEL_DEPTH : DEPTH + 0.05);
}

export interface TrapMarker {
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly team: number;
  readonly label: string;
  readonly alpha: number;
  /** The drawn extent (decal, ring and label) left and right edges, px; inside the arena at a wall. */
  readonly drawnL: number;
  readonly drawnR: number;
}

const states = new WeakMap<Phaser.Scene, () => readonly TrapMarker[]>();

/** The markers drawn on the last frame (test probe), or undefined before the view mounts or after teardown. */
export function trapState(arena: Phaser.Scene): readonly TrapMarker[] | undefined {
  return states.get(arena)?.();
}

/** Returns the feed for the sim's events: a Mote Swarm that ends shows how it went (mote-swarm-end.ts). */
export function mountTrapView(arena: Phaser.Scene, view: RenderView, reduceMotion: () => boolean, hud?: Phaser.Scene): (events: readonly SimEvent[]) => void {
  if (hud) mountTrapLifePips(arena, hud, view, reduceMotion);
  let parts: { g: Phaser.GameObjects.Graphics; glow: Phaser.GameObjects.Graphics; labels: Phaser.GameObjects.Text[] } | undefined;
  let rider: Phaser.GameObjects.Graphics | undefined;
  let markers: TrapMarker[] = [];
  const backed: boolean[] = [];
  const slimeLife: number[] = [];
  const slimeBurst: boolean[] = [];

  const label = (i: number): Phaser.GameObjects.Text => {
    const made = parts?.labels[i];
    if (made) return made;
    const t = arena.add
      .text(0, 0, '', { fontFamily: SERIF_FONT, fontSize: `${String(LABEL_PX)}px`, fontStyle: 'normal', color: '#b9b09c', stroke: '#0a0806', strokeThickness: 2, resolution: resolutionOf(arena) })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH + 0.05);
    if (parts) parts.labels[i] = t;
    return t;
  };

  const draw = (): void => {
    const ar = view.arcade();
    if (!ar) return;
    parts ??= { g: arena.add.graphics().setDepth(DEPTH), glow: arena.add.graphics().setDepth(DEPTH + 0.02).setBlendMode(1), labels: [] };
    const g = parts.g.clear();
    parts.glow.clear();
    rider?.clear();
    const reduced = reduceMotion();
    markers = [];
    const pf = arcadePlayfield();
    for (let i = 0; i * TRAP_VIEW_STRIDE < ar.traps.length; i++) {
      const [kind = 0, slotX = 0, slotY = 0, team = 0, armLeft = 0, lifeLeft = 0] = ar.traps.slice(i * TRAP_VIEW_STRIDE, (i + 1) * TRAP_VIEW_STRIDE);
      const mo = i * TRAP_MOMENT_STRIDE;
      const moment = (ar.trapMoment[mo + 1] ?? 0) > 0 ? (ar.trapMoment[mo] ?? 0) : 0;
      if (kind === 0) {
        if (moment !== 0) paintGhost(g, parts.glow, moment, ar.trapMoment[mo + 1] ?? 0, ar.trapMoment[mo + 2] ?? 0, ar.trapMoment[mo + 3] ?? 0, view.tick, reduced);
        slimeLife[i] = -1;
        slimeBurst[i] = false;
        parts.labels[i]?.setVisible(false);
        continue;
      }
      // The sim leaves a latched leech's slot where it caught hold while it drains its host anywhere: draw it on the host.
      const latched = (ar.trapLatched[i] ?? 0) !== 0;
      const host = latched && kind === TrapKind.puddle && ar.trapOwner[i] === LEECH_OWNER ? legsOfFoe(view, team) : undefined;
      const x = host?.x ?? slotX;
      const y = host?.y ?? slotY;
      if (host) rider ??= arena.add.graphics().setDepth(RIDER_DEPTH);
      const words = trapLabel(kind, teamFor(team, localSideOf(arena)), armLeft, localTwoOf(arena));
      const alpha = trapAlpha(armLeft, lifeLeft, view.tick, reduced);
      // At a side wall the decal tucks in (max 7 px) and the ring and label are cut at the wall instead of running off screen.
      const cx = x + TRAP_BOX_PX / 2;
      const cy = y + TRAP_BOX_PX / 2;
      const tuck = clampSpanX(cx - TRAP_DECAL_HALF_PX, cx + TRAP_DECAL_HALF_PX, pf.x, pf.x + pf.w);
      // Each kind has its own silhouette and motion (trap-paint.ts); the label and the range outline below carry the reading.
      const slimeNow = kind === TrapKind.puddle && ar.trapOwner[i] === SLIME_OWNER;
      const burst = slimeNow && slimeBurstLatched(slimeLife[i] ?? -1, slimeBurst[i] ?? false, lifeLeft, armLeft);
      slimeLife[i] = slimeNow ? lifeLeft : -1;
      slimeBurst[i] = burst;
      const phase = trapPhase(armLeft, lifeLeft, view.tick, reduced);
      paintTrap(host && rider ? rider : g, host && rider ? rider : parts.glow, kind, x + tuck, y, burst ? { ...phase, urgency: reduced ? 0 : Math.max(0, Math.min(1, 1 - lifeLeft / 20)) } : phase, alpha, TRAP_COLORS[kind] ?? 0xffffff, undefined, ar.trapOwner[i] ?? '', burst || latched || (ar.trapPool[i] ?? 0) !== 0 || moment !== 0, undefined, undefined, undefined, undefined, ar.trapRing[i] ?? -1, undefined, undefined, undefined, undefined, undefined, undefined, moment === TrapMoment.erupt);
      // The trigger range: a dark outline under a thin ash one (element-muted), so it reads on any floor; thin while arming, firmer once armed.
      // (A faint dotted ground ellipse, not a box: dashes on the floor plane, brighter once armed.)
      const col = mute(TRAP_COLORS[kind] ?? 0xffffff, 0.35, 0.8);
      const side = trapReachPx(kind, ar.trapOwner[i] ?? '', latched, (ar.trapRing[i] ?? -1) >= 0);
      const dashes = trapRangeDashes(cx, cy, pf.x, pf.x + pf.w, undefined, side);
      g.lineStyle(1.5, col, (armLeft > 0 ? 0.22 : 0.4) * alpha);
      let drawnL = cx - TRAP_DECAL_HALF_PX + tuck;
      let drawnR = cx + TRAP_DECAL_HALF_PX + tuck;
      for (let k = 0; k + 3 < dashes.length; k += 4) {
        const x0 = dashes[k] ?? 0;
        const x1 = dashes[k + 2] ?? 0;
        const wall = x0 === x1; // the wall line closes the ring: solid, 5 px, warm bronze (not white), spanning the whole ring so it reads at 1280x720
        if (wall) g.lineStyle(5, 0x9a5f2a, (armLeft > 0 ? 0.6 : 0.8) * alpha);
        g.lineBetween(x0, dashes[k + 1] ?? 0, x1, dashes[k + 3] ?? 0);
        if (wall) g.lineStyle(1.5, col, (armLeft > 0 ? 0.22 : 0.4) * alpha);
        drawnL = Math.min(drawnL, x0, x1);
        drawnR = Math.max(drawnR, x0, x1);
      }
      const t = label(i);
      if (t.text !== words) t.setText(words);
      const swarm = kind === TrapKind.minion;
      if ((backed[i] ?? false) !== swarm) backLabel(t, swarm);
      backed[i] = swarm;
      t.setPosition(labelX(cx, t.displayWidth, pf.x, pf.x + pf.w), cy - TRAP_DECAL_R * 0.6 - 8).setAlpha(swarm ? 1 : alpha * 0.85).setVisible(armLeft > 0); // words only while it arms: the armed trap reads by its art and range ring
      if (armLeft > 0) {
        drawnL = Math.min(drawnL, t.x - t.displayWidth / 2);
        drawnR = Math.max(drawnR, t.x + t.displayWidth / 2);
      }
      markers.push({ kind, x, y, team, label: words, alpha, drawnL, drawnR });
    }
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    parts?.g.destroy();
    parts?.glow.destroy();
    rider?.destroy();
    rider = undefined;
    // labels is sparse (a slot's text is made on first live use, so an empty slot 0 before a live slot 1 leaves a hole): skip holes.
    parts?.labels.forEach((t) => { t.destroy(); });
    parts = undefined;
    backed.length = 0;
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => markers);
  return mountSwarmEnds(arena, view, reduceMotion);
}
