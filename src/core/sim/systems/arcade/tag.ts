import { ENTRY_BOOST_SHIELD_TICKS, KO_ENTRANCE_INVULN_TICKS, RunEnd, TAG_INVULN_TICKS } from '../../../data/arcade';
import { isArcade, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ArcadeE, cooldownIdx, EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { castSelfAs } from '../abilities';
import { castMeleeAs } from '../melee';
import { endRun } from './run-move';
import { fire } from '../projectile';

/**
 * The tag entrance (FUN-DESIGN 2.6), called by `performSwap` once `to` is in play at `from`'s position: `to` takes
 * `from`'s facing and aim, is invulnerable TAG_INVULN_TICKS (KO_ENTRANCE_INVULN_TICKS when `from` was KO'd), and casts
 * its primary at once through the usual cast path (meter, press, count) with its cooldown left as it was: the entrance
 * attack is free. Emits `tagIn {from, to, team, entrance}` (`entrance` 1 when the attack was cast; it is not when `to`
 * cannot act, e.g. outside the fight phase or with guard held, or its primary is at its active cap). The team's combo
 * counter is untouched, and a live entry boost on `to` (armed by a partner support cast, expires ENTRY_BOOST_EXPIRE_TICKS after it) adds ENTRY_BOOST_SHIELD_TICKS of invulnerability, is consumed (an expired one is cleared too) and sets `boost` 1 on the event, so a tag while the opponent is stunned continues the combo. Returns at once in Classic. `entrance` false (delayed hyper link) skips the casts and emits `tagIn` with `entrance` 0 and `hyper` 1; invulnerability and the boost still apply.
 */
export function tagEntrance(world: SimWorld, sink: EventSink, team: number, from: number, to: number, entrance = true): void {
  const s = world.state;
  if (!isArcade(s)) return;
  endRun(s, sink, from, (s.flags[from] ?? 0) & EntityFlag.dead ? RunEnd.interrupted : RunEnd.tagged);
  const a = s.arcade;
  const g = now(s);
  const e = to * ARCADE_E;
  a[e + ArcadeE.invulnUntil] = g + ((s.flags[from] ?? 0) & EntityFlag.dead ? KO_ENTRANCE_INVULN_TICKS : TAG_INVULN_TICKS);
  const boosted = (a[e + ArcadeE.entryBoostUntil] ?? 0) > g ? 1 : 0;
  a[e + ArcadeE.entryBoostUntil] = 0;
  if (boosted) a[e + ArcadeE.invulnUntil] = (a[e + ArcadeE.invulnUntil] ?? 0) + ENTRY_BOOST_SHIELD_TICKS;
  a[e + ArcadeE.aim] = a[from * ARCADE_E + ArcadeE.aim] ?? 0;
  s.dir[to] = s.dir[from] ?? 0;
  if (!entrance) {
    sink.emit(to, SimEventKind.tagIn, { from, to, team, entrance: 0, boost: boosted, hyper: 1 });
    return;
  }
  const cd = cooldownIdx(to, 0);
  const ready = s.abil[cd] ?? 0;
  s.abil[cd] = 0;
  castSelfAs(world, sink, team, to, 0, g);
  castMeleeAs(world, sink, team, to, 0, g);
  fire(world, sink, team, to, 0, g);
  const cast = s.abil[cd] === 0 ? 0 : 1;
  s.abil[cd] = ready;
  sink.emit(to, SimEventKind.tagIn, { from, to, team, entrance: cast, boost: boosted });
}
