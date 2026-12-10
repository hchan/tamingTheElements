import type { AbilityDefB } from '../../../data/abilities-b';
import { DIR8_X, DIR8_Y, dir8FromSigns } from '../../../math/dir8';
import { cmdAxisX, cmdAxisY, type Command } from '../../commands';
import type { SimState } from '../../state';

/**
 * Steerable bolt (Arcade, data fields `steerEveryTicks` / `steerMaxTurns` on AbilityDefB; no shipped ability opts in).
 * Every `steerEveryTicks` ticks of age the bolt turns one dir8 step towards the owner's held direction, never more than
 * `steerMaxTurns` steps from its spawn dir. The spawn dir lives in `expireTick` (unused by a plain bolt). `dir` and
 * `vx/vy` change together; integer math only. The caller ends steering (flies straight) on owner swap or team change.
 */

/** Smallest signed dir8 distance of `d` from `from`, in -4..3. */
function signedTurns(d: number, from: number): number {
  return ((((d - from + 4) % 8) + 8) % 8) - 4;
}

/** Stores the spawn dir for a steerable bolt (no-op for a plain one). */
export function initSteer(s: SimState, id: number, def: AbilityDefB, dir: number): void {
  if ((def.steerEveryTicks ?? 0) > 0) s.expireTick[id] = dir;
}

/** One steer step for projectile `id` (caller checked Arcade, owner still controlled and the team unchanged). */
export function steerStep(s: SimState, id: number, def: AbilityDefB, age: number, ownerCmd: Command): void {
  const every = def.steerEveryTicks ?? 0;
  if (every <= 0 || age <= 0 || age % every !== 0) return;
  const held = dir8FromSigns(cmdAxisX(ownerCmd), cmdAxisY(ownerCmd));
  if (held < 0) return;
  const max = def.steerMaxTurns ?? 2;
  const spawn = s.expireTick[id] ?? 0;
  // Target offset from the spawn dir; the exact opposite (-4) counts as +4, then both clamp to the allowed arc.
  const want = Math.max(-max, Math.min(max, signedTurns(held, spawn) === -4 ? 4 : signedTurns(held, spawn)));
  const cur = signedTurns(s.dir[id] ?? 0, spawn);
  if (cur === want) return;
  const dir = (((spawn + cur + Math.sign(want - cur)) % 8) + 8) % 8;
  s.dir[id] = dir;
  s.vx[id] = (DIR8_X[dir] ?? 0) * (s.speed[id] ?? 0);
  s.vy[id] = (DIR8_Y[dir] ?? 0) * (s.speed[id] ?? 0);
}
