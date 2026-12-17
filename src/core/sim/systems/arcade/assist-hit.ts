import { AssistEnd, METER_DEAL_PM } from '../../../data/arcade';
import { ASSIST_DAMAGE_TAKEN_PM } from '../../../data/arcade-assist';
import { aabbOverlap, type Aabb } from '../../../math/aabb';
import { SimEventKind, type EventSink } from '../../events';
import { ASSIST_E, AssistE, EntityFlag, type SimState } from '../../state';
import { SUPER_BULLET } from '../ability-info';
import { assistantOf, endAssist } from './assist-phase';
import { gemPierced } from './gem-earth-air';
import { shardGrace } from './gem-effects';
import { arcadeHitAmount } from './hit';
import { gainMeter, meterForDamage } from './meter';
import { isInvulnerable } from './stun';

/**
 * Assist is hittable (FUN-DESIGN 2.31b, idea assist-hittable; flag yAssist, dark). While a team's assist is entering or
 * staying, the assistant is a second hurtbox for the other team's melee and projectiles (projectile.ts and melee.ts call
 * these only after the active hero was not hit, so the active hero is hit first). Supers, traps, hazards, charge, clash
 * and apocalypse never reach it.
 */

/**
 * The assistant of the team opposing `team` that a hit of `team` may land on, or -1: a running assist phase (O(1),
 * `assistantOf`) whose assistant is alive, benched and not dead (a KO swap that brought it in makes it the active hero,
 * hit as that, never twice), and neither translucent nor invulnerable (such an assistant is not hit and the assist goes on).
 * Always -1 without the assist block, so Arcade without yAssist and Classic never read further.
 */
export function enemyAssistant(s: SimState, team: number): number {
  if (s.assist.length === 0) return -1;
  const id = assistantOf(s, 1 - team);
  if (id < 0) return -1;
  const f = s.flags[id] ?? 0;
  if ((f & (EntityFlag.alive | EntityFlag.benched | EntityFlag.dead | EntityFlag.translucent)) !== (EntityFlag.alive | EntityFlag.benched)) return -1;
  return isInvulnerable(s, id) ? -1 : id;
}

/**
 * `source` (a melee or projectile entity of ability `defIdx`) hits the assistant `assistant` for `base` damage on behalf
 * of `attacker`. The amount is the plain Arcade hit amount (`arcadeHitAmount`: no combo scaling, no iced bonus, not a
 * super), then x ASSIST_DAMAGE_TAKEN_PM, then the 1 HP floor (the hit removes at most hp - 1). Emits `damage`; the
 * attacker's team gains METER_DEAL_PM of the share (the assistant's team gains nothing); then the assist ends
 * (`assistEnded`, reason hit). No guard, parry, Bubble, stun, combo, knockback, hit-stop or riders (a Snag does
 * damage only, no root). Returns the health removed.
 */
export function hitAssistant(
  s: SimState, sink: EventSink, source: number, attacker: number, assistant: number, base: number, defIdx: number,
): number {
  const amount = (arcadeHitAmount(s, attacker, assistant, base, defIdx, false, 1000, 1000) * ASSIST_DAMAGE_TAKEN_PM) / 1000;
  const hp = s.hp[assistant] ?? 0;
  const dealt = Math.max(0, Math.min(amount, hp - 1));
  s.hp[assistant] = hp - dealt;
  sink.emit(source, SimEventKind.damage, { target: assistant, attacker, amount: dealt });
  gainMeter(s, sink, source, s.team[source] ?? 0, meterForDamage(dealt, s.maxHp[assistant] ?? 0, METER_DEAL_PM));
  endAssist(s, sink, s.team[assistant] ?? 0, AssistEnd.hit);
  return dealt;
}

/**
 * Marks projectile `id` as a gem water shard (projectile.ts `gemSplit`). Shards and super icicles both carry SUPER_BULLET
 * (uncounted); the mark lets `shotHitsAssistant` tell them apart. Written only into the assist block, so a match without
 * it (Classic, Arcade without yAssist) keeps a byte-identical state and hash.
 */
export function markGemShard(s: SimState, id: number): void {
  if (s.assist.length > 0) s.assist[id * ASSIST_E + AssistE.shard] = 1;
}

/** True for a projectile marked by `markGemShard` (always false without the assist block). */
export const isGemShard = (s: SimState, id: number): boolean => (s.assist[id * ASSIST_E + AssistE.shard] ?? 0) === 1;

/**
 * Projectile side (projectile.ts, after the shot missed the active hero): the shot `id` with box `box` hits the enemy
 * assistant it overlaps for its current damage (`hp`) on behalf of its owner. Super bullets (`SUPER_BULLET`, Hailstorm
 * icicles) never hit it; gem water shards (SUPER_BULLET too, but marked by `markGemShard`) hit it like ordinary shots once
 * their split grace is over. A boulder that already pierced never hits it. True when it hit (the caller despawns the shot).
 */
export function shotHitsAssistant(s: SimState, sink: EventSink, id: number, box: Aabb): boolean {
  const foe = enemyAssistant(s, s.team[id] ?? 0);
  if (foe < 0 || gemPierced(s, id) || shardGrace(s, id)) return false;
  if ((s.hitMask[id] ?? 0) === SUPER_BULLET && !isGemShard(s, id)) return false;
  if (!aabbOverlap(box, { x: s.x[foe] ?? 0, y: s.y[foe] ?? 0, w: s.w[foe] ?? 0, h: s.h[foe] ?? 0 })) return false;
  hitAssistant(s, sink, id, s.owner[id] ?? 0, foe, s.hp[id] ?? 0, s.defId[id] ?? 0);
  return true;
}
