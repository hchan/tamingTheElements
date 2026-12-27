import { CorrectionSmoother } from '../net/correction-smoother';
import { HoldLerp } from '../loop/hold-lerp';
import { victimAnchor } from '../hud/combo-anchor';
import { getPrefs } from '../platform/a11y/prefs';
import { arcadePlayfield, type LockstepSession, type RenderCharacter, type RenderProjectile, type RenderView } from '@core/index';
import { CharacterView, frozenTintOf, lerp } from '../views/character-view';
import type { EntityViewPool } from '../views/entity-view-pool';
import type { ProjectileView } from '../views/projectile-view';
import type { MotionSmoother } from '../fx/ability-motion-view';
import type { ArcadeHudModel } from '../hud/arcade-hud';

/** What the per-frame drawing reads from the Arena scene (getters, so teardown clearing the scene's fields is seen). */
export interface ArenaDrawHost {
  session: () => LockstepSession | undefined;
  view: () => RenderView | undefined;
  pool: () => EntityViewPool<CharacterView> | undefined;
  projPool: () => EntityViewPool<ProjectileView> | undefined;
  motion: () => MotionSmoother | undefined;
  arcadeHud: () => ArcadeHudModel | undefined;
}

/** Per-frame sampling state and draw callbacks of the Arena (fields, so `update` allocates no closures). View only. */
export class ArenaDraw {
  frameTick = 0;
  frameAlpha = 0;
  /** Lerp weight for fighter and projectile positions (HoldLerp); `frameAlpha` stays for timing effects. */
  framePos = 0;
  frameLive = true;
  arcadeMatch = false;
  /** The active character id each combo is hitting, by the victim's team (-1 = none); set after the model update. */
  readonly comboActive: number[] = [-1, -1];
  readonly holdLerp = new HoldLerp();
  readonly smooth = new CorrectionSmoother();
  private readonly anchorBox = { x: 0, y: 0, w: 0, h: 0 };
  private readonly anchorOut = { headX: 0, headY: 0, laneX: 0 };
  /** Element of each team's character this frame (characters draw before projectiles); picks the Snag rope art. */
  private readonly teamElement: string[] = [];
  /** Drawn caster minus sim caster per team this frame (lerp of the sim step), for lunge and spin boxes. */
  private readonly casterShift: { dx: number; dy: number }[] = [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }];
  private simPos: { x: number; y: number } | undefined;
  private simPosId = -1;

  constructor(private readonly host: ArenaDrawHost) {}

  /** Position fraction: equals alpha unless the clock is held (hit-stop, super freeze, KO slow-mo); sampled once per frame. */
  samplePos(view: RenderView, alpha: number): void {
    const hold = view.arcade();
    this.holdLerp.sample(view.tick, hold ? hold.gameTick : view.tick, hold?.frozen ?? false, hold?.slowHold ?? false);
    this.framePos = this.holdLerp.fraction(alpha);
  }

  /** Probe only (sweepDrawn): one render frame at wall-clock alpha, through the same sampling and draw path as `update`. */
  drawSweepFrame(view: RenderView, alpha: number): void {
    this.samplePos(view, alpha);
    this.frameTick = view.tick;
    this.frameAlpha = alpha;
    this.frameLive = false;
    const pool = this.host.pool();
    pool?.begin();
    view.forEachCharacter(this.drawCharacter);
    pool?.end();
  }

  private readonly findSimPos = (c: RenderCharacter): void => {
    if (c.id === this.simPosId) this.simPos = { x: c.x, y: c.y };
  };

  /** Sim top-left of entity `id` (the box the character view draws from), or undefined when gone. */
  simPositionOf(view: RenderView, id: number): { x: number; y: number } | undefined {
    this.simPos = undefined;
    this.simPosId = id;
    view.forEachCharacter(this.findSimPos);
    return this.simPos;
  }

  /** Scene shutdown: forget the combo victims and the held-clock history. */
  reset(): void {
    this.comboActive[0] = -1;
    this.comboActive[1] = -1;
    this.holdLerp.reset();
  }

  readonly drawCharacter = (c: RenderCharacter): void => {
    if (this.host.session()) this.smooth.apply(c.id, c); // online: blend rollback corrections (view only)
    this.teamElement[c.team] = c.element;
    const cs = (this.casterShift[c.team] ??= { dx: 0, dy: 0 });
    cs.dx = lerp(c.px, c.x, this.framePos) - c.x;
    cs.dy = lerp(c.py, c.y, this.framePos) - c.y;
    const foe = this.host.motion()?.shiftFor(c.id);
    // The freeze tint is the Classic Tornado status only: the frozen flag also marks a melee caster's recovery (PARITY C08).
    const view = this.host.view();
    const tint = view ? frozenTintOf(view, c.id, this.arcadeMatch) : false;
    this.host.pool()?.acquire(c.id).apply(c, this.frameTick, this.frameAlpha, this.frameLive, tint, this.framePos, foe);
    // The combo counter follows its victim's head: fed from the same lerped position the sprite uses, once per frame. After a KO the
    // anchor freezes at the last spot (the victim is no longer the active character, or has no hp).
    const hud = this.host.arcadeHud();
    const attacker = 1 - c.team;
    if (hud && c.id === this.comboActive[c.team] && (c.hp > 0 || !hud.combos[attacker === 0 ? 0 : 1].anchored)) {
      const a = victimAnchor(c.px, c.x, c.py, c.y, c.w, c.h, this.framePos, arcadePlayfield().w, this.anchorBox, this.anchorOut, c.sprite);
      hud.anchorCombo(attacker === 0 ? 0 : 1, c.id, a.headX, a.headY, a.laneX);
    }
  };

  readonly drawProjectile = (p: RenderProjectile): void => {
    this.host.projPool()?.acquire(p.id).apply(p, this.framePos);
  };

  readonly drawMelee = (p: RenderProjectile): void => {
    const reduced = getPrefs().reduceMotion;
    this.host.projPool()?.acquire(p.id).apply(p, this.framePos, true, this.teamElement[p.team], { tick: this.frameTick, alpha: this.frameAlpha }, this.casterShift[p.team], reduced);
  };
}
