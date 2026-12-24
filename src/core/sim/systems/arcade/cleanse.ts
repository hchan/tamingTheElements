import { CLEANSE_COOLDOWN_TICKS, ENTRY_BOOST_EXPIRE_TICKS, SUPPORT_CAST_TICKS } from '../../../data/arcade';
import { CLEANSE_MINION_DAMAGE } from '../../../data/arcade-minions';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { Cmd } from '../../commands';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { cleanseSlows } from '../debuffs';
import { controlledId } from '../movement';
import { pending, Press, usePress } from './buffer';
import { cleanseCc, cleansableCc } from './cc';
import { cleanseOt, cleansableOt } from './over-time';
import { freeRoot } from './snag';
import { isFree } from './stun';
import { MINION_TOUCH_REACH_PX, minionAreaHit } from './trap-minion-area';
import { SupportResult, startSupport, supportReadyAt } from './support';
import { partnerId } from '../swap';
import { MagicSpell } from '../../../data/arcade-magic';
import { MAGIC_REFUSED, magicOn, trySpell } from './magic';
import { kindOf } from './terrain';

/**
 * The common Cleanse (ideas/done/elemental-cleanse.md): `Cmd.cleanse` (bit 9, buffered) ends the controlled hero's
 * debuffs, the same for all 12 heroes, on a CLEANSE_COOLDOWN_TICKS (10 s) cooldown held per character in
 * `ArcadeE.cleanseReadyAt`. Cleansable: the Snag root (the usual post-root immunity follows), the Puddle slow and the Ice
 * Blast and tidal slows; with the flags on also silence (withCrowdControl) and burning and venom (withOverTime). Stun is
 * not a debuff Cleanse can end. Either form of the cast also takes CLEANSE_MINION_DAMAGE off every armed foe minion whose touch
 * reaches the caster's box (MINION_TOUCH_REACH_PX; this disperses the Mote Swarm; none is planted while the minion flag is off).
 *
 * Partner cleanse (support slice D): the press with `Cmd.down` held, while a living bench partner exists, cleanses the
 * PARTNER with the same helpers instead of the caster. The caster is open to hits for SUPPORT_CAST_TICKS (`supportCastUntil`,
 * not `isFree`); the cooldown is shared: the caster's own `cleanseReadyAt` and the team's support pool (support.ts) both
 * stamp CLEANSE_COOLDOWN_TICKS, and both must be ready. Without a partner (1v1, partner down) the press is the plain
 * self Cleanse. Statuses keep running on a benched hero (they are absolute game ticks, and the over-time and status
 * passes visit every live entity), so a bench partner can arrive burning or rooted and this is how to fix that.
 */

/** Number of debuffs on `id` that Cleanse would end now. */
export function cleansableCount(world: SimWorld, id: number): number {
  const s = world.state;
  const e = id * ARCADE_E;
  const g = now(s);
  let n = 0;
  if ((s.arcade[e + ArcadeE.rootUntil] ?? 0) > g) n++;
  if ((s.arcade[e + ArcadeE.trapSlowUntil] ?? 0) > g) n++;
  return n + cleanseSlows(world, id, true) + cleansableCc(s, id) + cleansableOt(s, id);
}

/** The cast's hit on foe minions that could touch the caster `id`. */
function disperseMinions(s: SimState, sink: EventSink, team: number, id: number): void {
  minionAreaHit(s, sink, team, s.x[id] ?? 0, s.y[id] ?? 0, s.w[id] ?? 0, s.h[id] ?? 0, CLEANSE_MINION_DAMAGE, MINION_TOUCH_REACH_PX);
}

/**
 * `team`'s controlled hero casts on a pending cleanse press. Refused (the press stays buffered) outside the fight, while
 * not `isFree`, or on cooldown. A rooted or guarding hero may cast. Emits `cleanse {element, team, cleared}` (the partner branch adds `target` (the partner id) and `boost` 1, the entry boost it armed; element:
 * the hero's kind, 1..4 or 5 for void; cleared: debuffs ended, possibly 0).
 */
export function castCleanse(world: SimWorld, sink: EventSink, team: number): void {
  const s = world.state;
  const id = controlledId(world, team);
  if (id < 0 || !pending(s, team, Press.cleanse) || !inFight(s) || !isFree(s, id)) return;
  const e = id * ARCADE_E;
  const g = now(s);
  if (g < (s.arcade[e + ArcadeE.cleanseReadyAt] ?? 0)) return;
  const held = s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.prevCmd] ?? 0;
  if ((held & Cmd.down) !== 0 && partnerId(world, team) >= 0) {
    castPartnerCleanse(world, sink, team, id, e, g);
    return;
  }
  let lock = CLEANSE_COOLDOWN_TICKS;
  if (magicOn(s)) {
    lock = trySpell(world, team, MagicSpell.Cleanse); // withMagic: pays first; short of magic is refused, press kept
    if (lock === MAGIC_REFUSED) return;
  }
  s.arcade[e + ArcadeE.cleanseReadyAt] = g + lock;
  let cleared = 0;
  if ((s.arcade[e + ArcadeE.rootUntil] ?? 0) > g) cleared++;
  freeRoot(s, sink, id, id);
  if ((s.arcade[e + ArcadeE.trapSlowUntil] ?? 0) > g) cleared++;
  s.arcade[e + ArcadeE.trapSlowUntil] = 0;
  cleared += cleanseSlows(world, id);
  cleared += cleanseCc(world, sink, id);
  cleared += cleanseOt(world, sink, id);
  disperseMinions(s, sink, team, id);
  usePress(s, team, Press.cleanse);
  sink.emit(id, SimEventKind.cleanse, { element: kindOf(s, id), team, cleared });
}

/** Partner branch of `castCleanse`: refused (press kept) while the support pool cools; else it books both cooldowns and the cast. */
function castPartnerCleanse(world: SimWorld, sink: EventSink, team: number, id: number, e: number, g: number): void {
  const s = world.state;
  if (g < supportReadyAt(s, team)) return;
  if (magicOn(s) && trySpell(world, team, MagicSpell.PartnerCleanse) === MAGIC_REFUSED) return; // magic before the support pool
  if (startSupport(world, team, CLEANSE_COOLDOWN_TICKS) !== SupportResult.ok) return;
  const target = partnerId(world, team);
  s.arcade[e + ArcadeE.cleanseReadyAt] = g + CLEANSE_COOLDOWN_TICKS;
  s.arcade[e + ArcadeE.supportCastUntil] = g + SUPPORT_CAST_TICKS;
  const t = target * ARCADE_E;
  s.arcade[t + ArcadeE.entryBoostUntil] = g + ENTRY_BOOST_EXPIRE_TICKS;
  let cleared = 0;
  if ((s.arcade[t + ArcadeE.rootUntil] ?? 0) > g) cleared++;
  freeRoot(s, sink, id, target);
  if ((s.arcade[t + ArcadeE.trapSlowUntil] ?? 0) > g) cleared++;
  s.arcade[t + ArcadeE.trapSlowUntil] = 0;
  cleared += cleanseSlows(world, target);
  cleared += cleanseCc(world, sink, target);
  cleared += cleanseOt(world, sink, target);
  disperseMinions(s, sink, team, id);
  usePress(s, team, Press.cleanse);
  sink.emit(id, SimEventKind.cleanse, { element: kindOf(s, id), team, cleared, target, boost: 1 });
}
