import type Phaser from 'phaser';
import { SimEventKind, type RenderArcade, type RenderCharacter, type RenderProjectile, type RenderView, type SimEvent } from '@core/index';
import { PoseVfx } from './pose-vfx';
import { tagEntryOf } from './tag-entry';
import { CAST_Z, PROJ_CAST_GAP_MS, PROJ_CAST_Z, type ShadowPose } from './pose-depth';
import { FX_ELEMENTS } from './pose-vfx-math';
import { createFrameResolver, generatedSheets, type FrameResolver } from '../assets/sheet-frames';
import { SheetBook } from './pose-sheets';
import { fitToBox } from './hero-scale';
import { idleLookOf } from '../platform/idle-look';
import { applyIdleMotif } from './idle-motif';
import { FlashGate } from '../fx/flash-gate';
import { applyBackGait, applyLocomotion, backGaitOf, locomotionOf } from './locomotion';
import type { CharacterView } from './character-view';
import type { ProjectileView } from './projectile-view';
import { POSE_MS, PoseKind, follow, headingOf, resetPose, type Pose } from './pose-math';
import { SLOTS, PoseClock, type PoseState, type SheetDrawn } from './pose-layer-types';
import { afterimages, liftShadow, placePose, proceduralIdle, type FinishCtx } from './pose-layer-finish';
import { GhostPool } from './pose-ghosts';
import { PoseProjectiles } from './pose-projectiles';
import { ShakeDecay } from './pose-shake';
import { edgeSquash, type MotionInput } from './pose-motion';
import { PoseSlots } from './pose-slots';
import { PoseMelee } from './pose-melee';
import { PoseDepthState } from './pose-depth-state';
import { PoseCc } from './pose-cc';
import { drawnFacing, nearestFoeX } from './foe-facing';
import { TurnFlip } from './turn-flip';
import { HeroShade } from '../fx/hero-shade';
import { onSceneEnd } from './scene-end';
import { onWithdrawn } from '../net/withdrawn';
import { backingNow, sheetFrame, showFrame, type FrameCtx } from './pose-frames';
import { arcadePose, nearestCasterSlot, trackWalk, type WalkStep } from './pose-layer-steps';
import { confirmHit } from './pose-layer-hit-confirm';
import { drawnCharacters } from './pose-probe';
import { CHARGE_MS, DEAD_OR_BENCHED, SUPER_CHARGE_MS } from './pose-layer-consts';
export type { PoseState, SheetDrawn };
/** A drawn character in the sheet probe plus whether its hero shade filter is active (HeroShade). */
type ShadedDrawn = SheetDrawn & { shaded: boolean };

/**
 * The procedural pose layer (WP-arcade-pose-layer, FUN-DESIGN 2.16 step 1), a lazy chunk mounted by the Arena for every
 * match. It runs on the scene's `postupdate`, after the Arena has drawn the interpolated characters and projectiles
 * (`CharacterView` / `ProjectileView` stay the owner of position, size, flip, tint and alpha and reset them every
 * frame), and only adjusts what the pooled Images show: the walk frame (driven by the distance travelled on screen, so
 * the feet match the speed whatever the display refresh rate), a lean towards the heading and the aim, idle breathing,
 * and, in Arcade only, event poses (cast, hurt, guard, dash, KO, victory, tag-in) as scale, rotation, offset and alpha.
 * Projectiles get shortest-arc rotation easing, a short spawn ease-in and a fade-out ghost when they end. The camera
 * shake decays instead of stopping dead. View only: nothing here reads or writes sim state, one `postupdate` listener,
 * a fixed pool of ghost Images, no allocation per frame; everything goes with the Arena.
 */

export interface PoseLayerDeps {
  readonly scene: Phaser.Scene;
  readonly view: RenderView;
  readonly characters: { peek(id: number): Pick<CharacterView, 'image' | 'drawnScale' | 'shadowPose' | 'newRound'> | undefined };
  readonly projectiles: { peek(id: number): Pick<ProjectileView, 'image' | 'glow'> | undefined };
  readonly reduced: () => boolean;
  /** Sprite sheet lookup (default: the shipped manifest) and the URL base its atlases load from. */
  readonly sheets?: FrameResolver;
  readonly sheetBase?: string;
}

export class PoseLayer {
  /** Animation and VFX clocks and per-frame flags (read by the ghost pool and the projectile pass). */
  private readonly clk = new PoseClock();
  private posed = 0;
  private readonly shadowOut: ShadowPose = { dx: 0, dy: 0, scaleMul: 1, alphaMul: 1 };
  private readonly vfx: PoseVfx;
  readonly book: SheetBook;
  /** State the frame pickers in pose-frames.ts read, including the round winner (-1: none). */
  private readonly fc: FrameCtx;
  private readonly fin: FinishCtx;
  private readonly pose: Pose = resetPose({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });
  /** Per-character slot data (entity id masked into SLOTS). */
  private readonly s = new PoseSlots();
  private readonly echoGate = new FlashGate();
  /** 1 while the slot's charge is live (chargeStarted until chargeEnded, died or a new round): the view has no charge flag, so it is tracked here. */
  private readonly charging = new Uint8Array(SLOTS);
  private readonly eachChar =(c: RenderCharacter): void => { this.character(c); };
  private readonly eachX = (c: RenderCharacter): void => { this.s.simX[c.id & (SLOTS - 1)] = c.x; };
  private readonly readSimX = (): void => { this.deps.view.forEachCharacter(this.eachX); };
  private readonly eachProj = (p: RenderProjectile): void => { this.projectiles.update(p); };
  private readonly eachMelee = (p: RenderProjectile): void => { this.abil.update(p); };
  private readonly eachLateMelee = (p: RenderProjectile): void => { this.abil.retry(p); };

  private readonly ghosts: GhostPool;
  private readonly projectiles: PoseProjectiles;
  private readonly shake = new ShakeDecay();
  private readonly cc: PoseCc;
  private readonly depth = new PoseDepthState(this.clk);
  /** Melee boxes and the per-character ability smoothing state (lunge, settle, squeeze, last Hurricane hit). */
  private readonly abil = new PoseMelee(this.clk, {
    nearestCaster: (p) => nearestCasterSlot(this.s, p),
    castFrom: (best, p) => { this.castFrom(best, p); },
    dustAt: (j) => { this.dustAt(j); },
  });
  private readonly turn = new TurnFlip();
  private readonly shade: HeroShade;
  private readonly walk: WalkStep = { dist: 0, ddx: 0, ddy: 0, walking: false, m: 0 };
  private readonly motion: MotionInput = { fxMs: 0, reduced: false, settleAt: 0, lunging: false, squeezeAt: 0, squeezeDir: 1, strikeAt: -1e9, strikeDir: 1 };

  constructor(private readonly deps: PoseLayerDeps) {
    this.vfx = new PoseVfx(deps.scene);
    this.cc = new PoseCc(deps.scene);
    this.shade = new HeroShade(deps.scene);
    this.book = new SheetBook(deps.scene, deps.sheets ?? createFrameResolver(generatedSheets), deps.sheetBase ?? '');
    this.fc = { s: this.s, clk: this.clk, book: this.book, scene: deps.scene, victoryTeam: -1, victoryAt: 0 };
    this.fin = { s: this.s, clk: this.clk, abil: this.abil, depth: this.depth, vfx: this.vfx, echoGate: this.echoGate, shadowOut: this.shadowOut };
    this.ghosts = new GhostPool(deps.scene, this.clk, this.book);
    this.projectiles = new PoseProjectiles(this.clk, (id) => deps.projectiles.peek(id), this.vfx, this.ghosts, (p) => this.casterOf(p));
  }

  /** The rendered ghosts in use (test probe). */
  get state(): PoseState {
    return { animMs: this.clk.animMs, posed: this.posed, ghosts: this.ghosts.live, fx: this.vfx.live };
  }

  sheetProbe(): { loaded: string[]; characters: ShadedDrawn[] } {
    return {
      loaded: this.book.loaded,
      characters: drawnCharacters(this.deps.view, this.deps.characters, this.s, this.depth).map((d) => ({ ...d, shaded: this.shade.isOn(d.id & (SLOTS - 1)) })),
    };
  }

  /** Feeds one tick's events (once each: the caller dedupes). */
  consume(events: readonly SimEvent[]): void {
    if (this.deps.view.arcade() === undefined) return;
    for (const e of events) {
      switch (e.kind) {
        case SimEventKind.hitConfirmed: {
          const h = confirmHit(e, this.s, this.clk, this.abil, this.readSimX);
          this.start(h.slot, PoseKind.hurt, h.dir, h.power);
          break;
        }
        case SimEventKind.dashed: {
          const d = e['dir'] ?? 0;
          this.start(e.sourceId & (SLOTS - 1), PoseKind.dash, this.leanSide(e.sourceId & (SLOTS - 1), d), 1);
          break;
        }
        case SimEventKind.tagIn:
          this.ghosts.clearKo(e['team'] ?? 0); this.deps.view.forEachCharacter(this.eachX);
          this.start((e['to'] ?? 0) & (SLOTS - 1), PoseKind.tagIn, ...tagEntryOf(e, SLOTS - 1, this.s.team, this.s.have, this.s.simX));
          // The outgoing hero has left the stage: a wound that fells it this same tick drops no KO ghost on its partner.
          this.s.have[(e['from'] ?? 0) & (SLOTS - 1)] = 0;
          break;
        case SimEventKind.superStarted: {
          const s = (e['caster'] ?? e.sourceId) & (SLOTS - 1);
          this.vfx.charge(s, SUPER_CHARGE_MS, true);
          this.depth.holdSuper(s);
          break;
        }
        case SimEventKind.elementalCast:
          this.depth.castPulse(e.sourceId & (SLOTS - 1), CAST_Z);
          break;
        case SimEventKind.chargeEnded:
          this.charging[e.sourceId & (SLOTS - 1)] = 0;
          break;
        case SimEventKind.chargeStarted:
          this.charging[e.sourceId & (SLOTS - 1)] = 1;
          this.vfx.charge(e.sourceId & (SLOTS - 1), CHARGE_MS, false);
          this.depth.castPulse(e.sourceId & (SLOTS - 1), CAST_Z);
          break;
        case SimEventKind.died:
          this.charging[e.sourceId & (SLOTS - 1)] = 0;
          this.depth.reset(e.sourceId & (SLOTS - 1));
          this.shade.off(e.sourceId & (SLOTS - 1));
          this.knockOut(e.sourceId, e['team'] ?? -1);
          break;
        case SimEventKind.roundEnded:
          this.fc.victoryTeam = e['winner'] ?? -1;
          this.fc.victoryAt = this.clk.animMs;
          break;
        case SimEventKind.roundStarted:
          this.fc.victoryTeam = -1;
          this.charging.fill(0); this.projectiles.drop();
          // Back on the mark is not a step, however short the way: forget where each hero was drawn and any stride still on.
          this.s.have.fill(0); this.s.moving.fill(0); this.s.move.fill(0);
          for (let s = 0; s < SLOTS; s++) { this.depth.reset(s); this.shade.off(s); this.deps.characters.peek(s)?.newRound(); }
          break;
        default:
      }
    }
  }

  /** Events an online rollback took back: the long-lived effects they started end; poses correct themselves. */
  withdraw(gone: readonly SimEvent[]): void {
    for (const e of gone) {
      if (e.kind === SimEventKind.died) this.ghosts.clearKo(e['team'] ?? -1);
      else if (e.kind === SimEventKind.superStarted) {
        const s = (e['caster'] ?? e.sourceId) & (SLOTS - 1);
        this.vfx.stopSuper(s);
        this.depth.reset(s);
      }
    }
  }

  /** One rendered frame at wall time `nowMs` that lasted `deltaMs`. */
  frame(nowMs: number, deltaMs: number): void {
    const { view } = this.deps;
    const ar = view.arcade();
    this.clk.arcade = ar !== undefined;
    this.clk.reduced = this.deps.reduced();
    this.clk.advance(nowMs, deltaMs, view.tick, ar?.frozen === true);
    if (this.clk.arcade) this.vfx.frame(this.clk.fxDt, this.clk.reduced, this.s.have);
    if (ar?.frozen !== true) this.depth.expireHolds();
    this.clk.frameNo++;
    this.posed = 0;
    // The foe may have a higher id than the hero: every sim x is read before any character is posed.
    if (this.clk.arcade) view.forEachCharacter(this.eachX);
    // Melee boxes first, so a cast pose starts on the frame the box appears; they are never visited by the projectile pass below.
    if (this.clk.arcade) {
      view.forEachProjectile(this.eachMelee, true);
      this.abil.endFrame();
    }
    view.forEachCharacter(this.eachChar);
    // A hero drawn for the first time just now (tag-in) may own a box that found no caster above.
    if (this.clk.arcade) view.forEachProjectile(this.eachLateMelee, true);
    view.forEachProjectile(this.eachProj);
    this.projectiles.endFrame();
    this.ghosts.fade();
    this.shake.update(this.deps.scene);
  }

  /** Lean side (+1 right, -1 left) of an 8-way dir; straight up or down (no x part) uses the hero's facing, right if that is vertical too. */
  private leanSide(slot: number, dir: number): number {
    const sign = (d: number): number => (d === 0 || d === 1 || d === 7 ? 1 : d >= 3 && d <= 5 ? -1 : 0);
    return sign(dir) || sign(this.s.face[slot] ?? 0) || 1;
  }

  /** The facing to draw: the sim aim, turned toward the foe while the hero cannot act (stun, guard, root, dash pose, charge; foe-facing.ts). */
  private drawnAim(c: RenderCharacter, i: number, ar: RenderArcade): number {
    const aim = ar.aim(c.id);
    const k = this.s.kind[i] ?? 0;
    const dashing = k === PoseKind.dash && this.clk.animMs - (this.s.kindAt[i] ?? 0) < (POSE_MS[k] ?? 0);
    const locked = dashing || this.charging[i] === 1 || ar.stunned(c.id) || ar.guarding(c.id) || ar.rooted(c.id);
    if (!locked) return aim;
    return drawnFacing(aim, true, c.x, nearestFoeX(c.x, c.team, this.s.have, this.s.team, this.s.simX), this.s.face[i] ?? aim);
  }

  private start(slot: number, kind: number, dir: number, power: number): void {
    this.s.kind[slot] = kind;
    this.s.kindAt[slot] = this.clk.animMs; this.s.kindFxAt[slot] = this.clk.fxMs;
    this.s.kindDir[slot] = dir; this.s.kindPower[slot] = power;
  }

  private character(c: RenderCharacter): void {
    const v = this.deps.characters.peek(c.id);
    const i = c.id & (SLOTS - 1);
    // Every character of the match (the bench too) gets its sheet loaded, if the manifest has one.
    this.book.want(c.sprite);
    if (!v || (c.flags & DEAD_OR_BENCHED) !== 0) {
      this.s.have[i] = 0;
      this.s.moving[i] = 0;
      this.s.back[i] = 0;
      this.depth.hide(i);
      this.shade.off(i);
      return;
    }
    const img = v.image;
    // The visual box CharacterView just drew (feet-anchored); every frame shown is fitted to it, so a frame swap never pops size.
    const bx = img.x;
    const by = img.y;
    const bw = c.w * v.drawnScale;
    const bh = c.h * v.drawnScale;
    const o = i * 4;
    this.s.base[o] = bx;
    this.s.base[o + 1] = by;
    this.s.base[o + 2] = bw;
    this.s.base[o + 3] = bh;
    this.s.team[i] = c.team;
    this.s.elem[i] = Math.max(FX_ELEMENTS.indexOf(c.element), 0);
    // The drawn position without the hit-stop jitter (which only exists while the character is held still).
    const dx = c.x !== c.px ? img.x : c.x;
    const dy = c.y !== c.py ? img.y : c.y;
    if (this.clk.arcade) this.vfx.anchor(i, bx, by, bw, bh, this.s.elem[i] ?? 0);
    const w = this.walk;
    trackWalk(this.s, this.clk, i, dx, dy, w);
    const { dist, ddx, ddy, walking, m } = w;
    const dt = this.clk.dt;
    const ar = this.deps.view.arcade();
    const face = ar ? this.drawnAim(c, i, ar) : c.dir;
    this.s.face[i] = face;
    this.s.spriteOf[i] = c.sprite;
    const backing = ar !== undefined && backingNow(this.fc, c, i, ar, face);
    const b = (this.s.back[i] ?? 0) + ((backing ? 1 : 0) - (this.s.back[i] ?? 0)) * follow(dt, 80);
    this.s.back[i] = b;
    const gait = backGaitOf(c.sprite);

    // A sheet row when the character has one (its own art carries the walk, idle and lean), else the legacy art: the walk
    // cycle by distance walked (all views), the facing, and the procedural lean and bob for 8-way movement and aim.
    this.s.bakedBack[i] = 0;
    const sheet = this.book.has(c.sprite) ? sheetFrame(this.fc, c, i, face, walking || m > 0.05) : undefined;
    showFrame(this.fc, img, c, i, face, sheet, m, walking, b, gait);
    fitToBox(img, bx, by, bw, bh);

    const p = resetPose(this.pose);
    if (!this.clk.reduced && !sheet) {
      proceduralIdle(p, this.s, this.clk, i, walking, walking ? headingOf(ddx, ddy) : -1, face, m, b);
    }
    // Wings flap and knees bend while moving (per-hero flags, views/locomotion.ts); nothing under reduced motion.
    // While backing away the forward cues fade out and the hero's back gait fades in (no double flap or knee dip).
    applyLocomotion(p, locomotionOf(c.sprite), m * (1 - b), this.s.phase[i] ?? 0, this.clk.animMs + i * 131, this.clk.reduced);
    // Idle body motif (idle-element-auras): a small per-hero move while standing, sheet heroes included; boxed rigs keep rot/oy/alpha.
    const boxedRig = sheet !== undefined && sheet.box.w !== sheet.rect.w;
    const look = idleLookOf(c.sprite, c.element);
    const r0 = p.rot;
    const o0 = p.oy;
    const a0 = p.alpha;
    applyIdleMotif(p, look.motif, this.clk.animMs + i * 211, (1 - m) * (1 - b), this.clk.reduced, boxedRig, look.amount);
    this.s.mRot[i] = p.rot - r0;
    this.s.mOy[i] = p.oy - o0;
    this.s.mAlpha[i] = a0 === 0 ? 1 : p.alpha / a0;
    applyBackGait(p, gait, this.s.bakedBack[i] === 1 ? 0 : m * b, this.s.backSide[i] ?? 1, this.s.phase[i] ?? 0, this.clk.animMs + i * 131, this.clk.reduced);
    if (!this.clk.reduced) {
      const e = this.s.edge[i] ?? 0;
      if (e !== 0 && !edgeSquash(p, e, this.clk.animMs - (this.s.edgeAt[i] ?? 0))) this.s.edge[i] = 0;
    }
    const lungeTrail = ar ? arcadePose(this.s, this.clk, this.abil, this.fc, this.motion, p, c, i, ar, w) : false;
    // Crowd-control body look (cc-pose.ts): hold and release poses plus the frost tint, from the overlay's tracker.
    this.cc.apply(p, img, c, i, m, this.clk.reduced);
    // Portrait rigs (boxed frames, ADR-0020) bake their own weighty motion: no runtime squash and stretch on top (owner: no
    // bouncy squash; it also made the painted body jump ~5% in height). Lean, offsets and fades still apply.
    if (sheet && sheet.box.w !== sheet.rect.w) {
      p.sx = 1;
      p.sy = 1;
    }
    // Turn-around card flip: X scale dips when the drawn mirror state changes (draw only; the hit box is the sim's).
    const flipScale = this.turn.scale(i, img.flipX, this.clk.animMs, this.clk.reduced);
    p.sx *= flipScale;
    // Depth step (Arcade): a super or cast steps the hero toward the camera, last before place() so it sits on every other pose.
    if (this.clk.arcade) this.depth.step(i, p, bh, boxedRig);
    this.shade.apply(img, i, this.clk.arcade ? (this.depth.z[i] ?? 0) : 0, flipScale, this.clk.reduced);
    if (placePose(img, bx + bw / 2, by + bh, p)) this.posed++;
    afterimages(this.fin, img, i, c.sprite, look.signature, dist, lungeTrail, (1 - m) * (1 - b), this.deps.view.tick);
    liftShadow(this.fin, i, bh, v);
  }

  /** The cast pose, depth pulse and release flare for the caster `best` of `p`. */
  private castFrom(best: number, p: RenderProjectile): void {
    if (this.clk.fxMs - (this.depth.castAt[best] ?? -1e9) >= PROJ_CAST_GAP_MS) this.depth.castPulse(best, PROJ_CAST_Z);
    this.start(best, PoseKind.cast, this.leanSide(best, p.dir), 1);
    this.vfx.release(best);
  }

  /** A projectile first seen: the nearest same-team character just cast it. Returns that caster's element index (-1: none seen yet). */
  private casterOf(p: RenderProjectile): number {
    const best = nearestCasterSlot(this.s, p);
    if (best < 0) return -1;
    this.castFrom(best, p);
    return this.s.elem[best] ?? 0;
  }

  /** A dust puff at the feet of character slot `j` (the box centre bottom CharacterView drew last). */
  private dustAt(j: number): void {
    const o = j * 4;
    this.vfx.dust((this.s.base[o] ?? 0) + (this.s.base[o + 2] ?? 0) / 2, (this.s.base[o + 1] ?? 0) + (this.s.base[o + 3] ?? 0), this.s.elem[j] ?? 0, this.clk.reduced);
  }

  /**
   * The KO fall of character `id`: a ghost copy of its last drawn image falls over and fades while the real one is hidden.
   * A hero the last frame did not show on stage (benched, or not drawn since it tagged in) has an empty or old image: no ghost.
   */
  private knockOut(id: number, team: number): void {
    const v = this.deps.characters.peek(id);
    const slot = id & (SLOTS - 1);
    if (!v || this.s.have[slot] !== 1) return;
    this.ghosts.knockOut(v.image, team, this.s.base, id, this.s.spriteOf[slot] ?? '', this.s.face[slot] ?? 0);
  }

  destroy(): void {
    this.shade.destroy();
    this.ghosts.destroy();
    this.vfx.destroy();
  }
}
const layers = new WeakMap<Phaser.Scene, PoseLayer>();

/** Test probe: the sheets loaded and, per drawn character, the texture, frame, mirror and rotation shown (undefined before the mount). */
export function sheetState(scene: Phaser.Scene): { loaded: string[]; characters: ShadedDrawn[] } | undefined {
  const layer = layers.get(scene);
  return layer?.sheetProbe();
}

/** Mounts the layer in the Arena `scene`; returns the event consumer the Arena feeds each tick. Torn down with the scene. */
export function mountPoseLayer(
  scene: Phaser.Scene,
  view: RenderView,
  characters: PoseLayerDeps['characters'],
  projectiles: PoseLayerDeps['projectiles'],
  prefs: () => { readonly reduceMotion: boolean },
): (events: readonly SimEvent[]) => void {
  // Dev and test builds only: an e2e may hand in its own sheets manifest (a fixture atlas served by the test, never shipped).
  const fixture = import.meta.env.DEV || import.meta.env.MODE === 'test' ? window.__TTE_SHEETS__ : undefined;
  const sheets = fixture === undefined ? undefined : createFrameResolver(fixture);
  const layer = new PoseLayer({
    scene, view, characters, projectiles, reduced: () => prefs().reduceMotion, sheetBase: import.meta.env.BASE_URL, ...(sheets && { sheets }),
  });
  layers.set(scene, layer);
  const onFrame = (time: number, delta: number): void => { layer.frame(time, delta); };
  const offWithdrawn = onWithdrawn(scene, (gone) => { layer.withdraw(gone); });
  const off = (): void => {
    scene.events.off('postupdate', onFrame).off('shutdown', off).off('destroy', off);
    offWithdrawn();
    layers.delete(scene);
    layer.destroy();
  };
  scene.events.on('postupdate', onFrame);
  onSceneEnd(scene, off);
  return (events) => { layer.consume(events); };
}