import { PUSH_APART_PX } from '../../../data/arcade';
import { aabbOverlap } from '../../../math/aabb';
import type { SimWorld } from '../../world';
import { chargeTick, dashTick } from './stun';
import { rockStop } from './terrain';

/** Fighter `id` shifted by `d` px along one axis, clamped to the arena; returns the px it actually moved (signed). */
function shift(world: SimWorld, id: number, horizontal: boolean, d: number): number {
  const s = world.state;
  const a = world.arena;
  const x0 = s.x[id] ?? 0;
  const y0 = s.y[id] ?? 0;
  if (horizontal) s.x[id] = Math.min(Math.max(x0 + d, a.x), a.x + a.w - (s.w[id] ?? 0));
  else s.y[id] = Math.min(Math.max(y0 + d, a.y), a.y + a.h - (s.h[id] ?? 0));
  rockStop(s, id, x0, y0);
  return horizontal ? (s.x[id] ?? 0) - x0 : (s.y[id] ?? 0) - y0;
}

/**
 * Hero push-apart (QA r3, SIM_VERSION 126, Arcade only; FUN-DESIGN 2.3b): while the two fighters' boxes overlap, each
 * slides min(PUSH_APART_PX, ceil(overlap / 2)) px away from the other along the axis with the smaller overlap. Equal
 * centres: team 0 goes left/up, team 1 right/down. A fighter held by a wall or a rock passes its share to the other.
 * `a` and `b` are the two controlled fighters (movement.ts passes them: importing controlledId here would be a cycle).
 * Skipped while either dashes or charges (those moves own their travel). Integer math, no event.
 */
export function pushApart(world: SimWorld, a: number, b: number): void {
  const s = world.state;
  if (a < 0 || b < 0) return;
  const ax = s.x[a] ?? 0;
  const ay = s.y[a] ?? 0;
  const bx = s.x[b] ?? 0;
  const by = s.y[b] ?? 0;
  const aw = s.w[a] ?? 0;
  const ah = s.h[a] ?? 0;
  const bw = s.w[b] ?? 0;
  const bh = s.h[b] ?? 0;
  if (!aabbOverlap({ x: ax, y: ay, w: aw, h: ah }, { x: bx, y: by, w: bw, h: bh })) return;
  if (dashTick(s, a) > 0 || dashTick(s, b) > 0 || chargeTick(s, a) > 0 || chargeTick(s, b) > 0) return;
  const overX = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
  const overY = Math.min(ay + ah, by + bh) - Math.max(ay, by);
  const horizontal = overX <= overY;
  const over = horizontal ? overX : overY;
  const step = Math.min(PUSH_APART_PX, Math.ceil(over / 2));
  // Direction of a: away from b along the axis (centre compare; a tie sends team 0 low, team 1 high).
  const ca = horizontal ? ax * 2 + aw : ay * 2 + ah;
  const cb = horizontal ? bx * 2 + bw : by * 2 + bh;
  const sign = ca <= cb ? -1 : 1;
  const movedA = shift(world, a, horizontal, sign * step);
  const movedB = shift(world, b, horizontal, -sign * step);
  // A blocked fighter passes its share to the other one.
  const shortA = step - Math.abs(movedA);
  const shortB = step - Math.abs(movedB);
  if (shortA > 0) shift(world, b, horizontal, -sign * shortA);
  if (shortB > 0) shift(world, a, horizontal, sign * shortB);
}
