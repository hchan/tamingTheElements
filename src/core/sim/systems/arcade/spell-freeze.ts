import { FREEZE_RANGE_X, FREEZE_RANGE_Y, FREEZE_TICKS } from '../../../data/arcade-magic';
import { SnagEvent } from '../../../data/arcade';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ArcadeE } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { isInvulnerable } from './stun';

/**
 * Freeze (design archon-magic.md decision 9, slice M4): a FREEZE_TICKS root on the foe's controlled hero, written
 * exactly like `snagHit` (`rootUntil`, `snag` rooted event), so `expireRoots` grants the usual root immunity and Cleanse
 * (`freeRoot`) ends it. Guard and parry do not stop it. `freezeTarget` is a pure check: it returns the foe id, or -1
 * when the cast is refused (no foe, already rooted or root-immune, invulnerable, dashing, or out of FREEZE_RANGE_X / _Y),
 * so the caller spends nothing on a refusal.
 */
export function freezeTarget(world: SimWorld, team: number, id: number): number {
  const s = world.state;
  const foe = controlledId(world, 1 - team);
  if (foe < 0) return -1;
  const e = foe * ARCADE_E;
  const g = now(s);
  if ((s.arcade[e + ArcadeE.rootUntil] ?? 0) > g || (s.arcade[e + ArcadeE.rootImmuneUntil] ?? 0) > g) return -1;
  if (isInvulnerable(s, foe) || (s.arcade[e + ArcadeE.dashUntil] ?? 0) > g) return -1;
  if (Math.abs((s.x[foe] ?? 0) - (s.x[id] ?? 0)) > FREEZE_RANGE_X) return -1;
  if (Math.abs((s.y[foe] ?? 0) - (s.y[id] ?? 0)) > FREEZE_RANGE_Y) return -1;
  return foe;
}

/** Roots `foe` (from `freezeTarget`) for FREEZE_TICKS and emits the Snag root event with `source` as the caster. */
export function applyFreeze(world: SimWorld, sink: EventSink, source: number, foe: number): void {
  const s = world.state;
  s.arcade[foe * ARCADE_E + ArcadeE.rootUntil] = now(s) + FREEZE_TICKS;
  sink.emit(source, SimEventKind.snag, { id: foe, reason: SnagEvent.rooted });
}
