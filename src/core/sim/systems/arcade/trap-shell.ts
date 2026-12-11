import {
  SHELL_FRONT_PX, SHELL_HP, SHELL_OWNER, STONE_SHELL_ENABLED, TRAP_BOX_PX, TrapKind, TrapReason,
} from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { DIR8_X, DIR8_Y } from '../../../math/dir8';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** True when `id` is Rokcore with the Stone Shell flag `shell` (default STONE_SHELL_ENABLED) on and `kind` is the Spike. */
export function isShell(s: SimState, id: number, kind: number, shell: boolean = STONE_SHELL_ENABLED): boolean {
  return shell && kind === TrapKind.spike && CHARACTERS[s.defId[id] ?? 0]?.id === SHELL_OWNER;
}

function endShell(s: SimState, sink: EventSink, slot: number, reason: number): void {
  const b = slotBase(slot);
  const a = s.arcade;
  sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
    slot, trap: a[b + TrapF.kind] ?? 0, reason, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team: a[b + TrapF.team] ?? 0,
  });
  a.fill(0, b, b + TRAP_STRIDE);
}

/**
 * One shell tick (the caller routes only shell slots here). Arming tick: emits `trapArmed` and stores the hp as `armAt` = -SHELL_HP.
 * Armed, in the fight: ends on `endAt` (`timeout`), else moves to SHELL_FRONT_PX ahead of its owner (integer maths, clamped to the arena).
 */
export function stepShell(world: SimWorld, sink: EventSink, slot: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const armAt = a[b + TrapF.armAt] ?? 0;
  if (armAt >= 0) {
    if (g < armAt) return;
    if (g === armAt) sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapArmed, { slot, trap: a[b + TrapF.kind] ?? 0 });
    a[b + TrapF.armAt] = -SHELL_HP;
  }
  if (!inFight(s)) return;
  if (g >= (a[b + TrapF.endAt] ?? 0)) {
    endShell(s, sink, slot, TrapReason.timeout);
    return;
  }
  const o = a[b + TrapF.owner] ?? 0;
  const ar = world.arena;
  const d = s.dir[o] ?? 0;
  const cx = (s.x[o] ?? 0) + (s.w[o] ?? 0) / 2 + (DIR8_X[d] ?? 0) * SHELL_FRONT_PX;
  const cy = (s.y[o] ?? 0) + (s.h[o] ?? 0) / 2 + (DIR8_Y[d] ?? 0) * SHELL_FRONT_PX;
  a[b + TrapF.x] = Math.trunc(Math.min(Math.max(cx - TRAP_BOX_PX / 2, ar.x), ar.x + ar.w - TRAP_BOX_PX));
  a[b + TrapF.y] = Math.trunc(Math.min(Math.max(cy - TRAP_BOX_PX / 2, ar.y), ar.y + ar.h - TRAP_BOX_PX));
}

/**
 * Shot `id` against every armed other-team shell (Arcade only, called by the projectile pass): true when it overlaps one, the caller
 * removes the shot. The shell loses the shot's damage (its `hp`, at least 1, whole number) and breaks (`broken`) at 0. Emits `projectileBlocked`.
 */
export function shellBlocks(s: SimState, sink: EventSink, id: number, shell: boolean = STONE_SHELL_ENABLED): boolean {
  if (!shell) return false;
  const a = s.arcade;
  const sx = s.x[id] ?? 0;
  const sy = s.y[id] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.spike || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === s.team[id]) continue;
    if (!isShell(s, a[b + TrapF.owner] ?? 0, TrapKind.spike, shell)) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(sx < tx + TRAP_BOX_PX && tx < sx + (s.w[id] ?? 0) && sy < ty + TRAP_BOX_PX && ty < sy + (s.h[id] ?? 0))) continue;
    sink.emit(id, SimEventKind.projectileBlocked, { x: sx, y: sy });
    const left = -(a[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(s.hp[id] ?? 0));
    if (left <= 0) endShell(s, sink, slot, TrapReason.broken);
    else a[b + TrapF.armAt] = -left;
    return true;
  }
  return false;
}
