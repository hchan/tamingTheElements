import { GNARLROOT_ENABLED, GNARL_BURN_TICKS, GNARL_DAMAGE, GNARL_OWNER, GNARL_REACH_PX, GNARL_WHIP_TICKS, KNOCKBACK_Q4, HitStrength, TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { dir8FromSigns } from '../../../math/dir8';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, STATUS_SLOTS, TRAP_STRIDE, TRAP_TABLE, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { applyArcadeHit, TRAP_URCHIN_DEF } from './hit';
import { setKnockback } from './knockback';
import { snagHit } from './snag';
import { isInvulnerable } from './stun';
import { StatusField, StatusId, statusBase } from '../status';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** True when `id` is Treenoc with the Gnarlroot flag `thorn` (default GNARLROOT_ENABLED) on and `kind` is the Spike. */
export function isGnarl(s: SimState, id: number, kind: number, thorn: boolean = GNARLROOT_ENABLED): boolean {
  return thorn && kind === TrapKind.spike && CHARACTERS[s.defId[id] ?? 0]?.id === GNARL_OWNER;
}

/** Fire reached the Gnarlroot in `slot`: its life shrinks to GNARL_BURN_TICKS from now (never longer). */
export function burnGnarl(s: SimState, slot: number): void {
  const b = slotBase(slot);
  s.arcade[b + TrapF.endAt] = Math.min(s.arcade[b + TrapF.endAt] ?? 0, now(s) + GNARL_BURN_TICKS);
}

/** Removes this sapling's mark from `foe`; true when it was left at the previous whip (start = g - GNARL_WHIP_TICKS). */
function takeMark(s: SimState, foe: number, owner: number, slot: number, g: number): boolean {
  let hit = false;
  for (let i = 0; i < STATUS_SLOTS; i++) {
    const b = statusBase(foe, i);
    if ((s.status[b + StatusField.id] ?? 0) !== StatusId.gnarlMark || s.status[b + StatusField.source] !== owner || s.status[b + StatusField.mag] !== slot) continue;
    hit = hit || s.status[b + StatusField.start] === g - GNARL_WHIP_TICKS;
    s.status.fill(0, b, b + 5);
  }
  return hit;
}

/** Writes this sapling's mark on `foe` (lives one tick past the next whip); skipped when no status slot is free. */
function markFoe(s: SimState, foe: number, owner: number, slot: number, g: number): void {
  for (let i = 0; i < STATUS_SLOTS; i++) {
    const b = statusBase(foe, i);
    if ((s.status[b + StatusField.id] ?? 0) !== StatusId.none) continue;
    s.status[b + StatusField.id] = StatusId.gnarlMark;
    s.status[b + StatusField.source] = owner;
    s.status[b + StatusField.start] = g;
    s.status[b + StatusField.expire] = g + GNARL_WHIP_TICKS + 1;
    s.status[b + StatusField.mag] = slot;
    return;
  }
}

/**
 * One Gnarlroot tick (the caller routes only gnarl slots here). Arming tick: emits `trapArmed`. Armed, in the fight: ends at `endAt`
 * (`timeout`); on every GNARL_WHIP_TICKS since arming whips a vulnerable foe in the GNARL_REACH_PX square (damage, light knockback, a root when the same
 * foe was also in reach at the previous whip, see takeMark). The sapling stays in its slot, so it never emits `trapTriggered` for a whip.
 */
export function stepGnarl(world: SimWorld, sink: EventSink, slot: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const armAt = a[b + TrapF.armAt] ?? 0;
  const owner = a[b + TrapF.owner] ?? 0;
  if (g === armAt) sink.emit(owner, SimEventKind.trapArmed, { slot, trap: a[b + TrapF.kind] ?? 0 });
  if (g < armAt || !inFight(s)) return;
  if (g >= (a[b + TrapF.endAt] ?? 0)) {
    sink.emit(owner, SimEventKind.trapTriggered, {
      slot, trap: a[b + TrapF.kind] ?? 0, reason: TrapReason.timeout, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team: a[b + TrapF.team] ?? 0,
    });
    a.fill(0, b, b + TRAP_STRIDE);
    return;
  }
  const n = g - armAt;
  if (n % GNARL_WHIP_TICKS !== 0) return;
  const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
  if (foe < 0 || isInvulnerable(s, foe)) return;
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  const h = GNARL_REACH_PX / 2;
  const fx = s.x[foe] ?? 0;
  const fy = s.y[foe] ?? 0;
  if (!(fx < cx + h && cx - h < fx + (s.w[foe] ?? 0) && fy < cy + h && cy - h < fy + (s.h[foe] ?? 0))) return;
  const dx = fx + (s.w[foe] ?? 0) / 2 - cx;
  const dy = fy + (s.h[foe] ?? 0) / 2 - cy;
  const d = dir8FromSigns(Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : dx, Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : dy);
  const dir = d >= 0 ? d : a[b + TrapF.team] === 0 ? 0 : 4;
  const lingered = takeMark(s, foe, owner, slot, g);
  markFoe(s, foe, owner, slot, g);
  if (applyArcadeHit(world, sink, owner, owner, foe, GNARL_DAMAGE, TRAP_URCHIN_DEF, dir) > 0) {
    setKnockback(s, foe, KNOCKBACK_Q4[HitStrength.light], dir);
    a[foe * ARCADE_E + ArcadeE.juggle] = (a[foe * ARCADE_E + ArcadeE.juggle] ?? 0) + 1;
    if (lingered) snagHit(world, sink, owner, foe);
  }
}
