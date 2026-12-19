import { SUPPORT_CAST_TICKS, SUPPORT_HEAL_COOLDOWN_TICKS, SUPPORT_HEAL_HALVE_ABOVE_PM, SUPPORT_HEAL_PM, OtKind } from '../../../data/arcade';
import { inFight, now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { StatusId } from '../status';
import { partnerId } from '../swap';
import { pending, Press, usePress } from './buffer';
import { isSilenced } from './cc-state';
import { applyOt, healFactorPm } from './over-time';
import { isFree } from './stun';
import { MagicSpell } from '../../../data/arcade-magic';
import { MAGIC_REFUSED, magicOn, trySpell } from './magic';
import { SupportResult, startSupport, supportReadyAt } from './support';

/**
 * Bench heal (support slice B, ideas/brainstorm/support-bench-heal.md): the elemental press with `Cmd.down` held, while a
 * living bench partner exists, heals the PARTNER instead of starting the caster's element ability. The instant heal is
 * SUPPORT_HEAL_PM per mille of the partner's max HP (halved above SUPPORT_HEAL_HALVE_ABOVE_PM of max HP, scaled by
 * `healFactorPm` so venom halves it), clamped so HP never passes the partner's `restCap`; with withOverTime on the partner
 * also gets mending. Refused (press kept, nothing spent) while the team support pool cools or the partner is already at
 * its `restCap`. Books the shared support pool and the caster's SUPPORT_CAST_TICKS vulnerable cast. Emits `otPulse
 * {status: mending, heal: 1}` on the partner for the instant part (no new event kind).
 */

/** True when `team`'s elemental press is the partner chord (down held and a living bench partner exists). */
export function isBenchHealChord(world: SimWorld, team: number): boolean {
  const held = world.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.prevCmd] ?? 0;
  return (held & Cmd.down) !== 0 && partnerId(world, team) >= 0;
}

/** Instant heal `partner` would get now (0 = already at restCap). */
export function benchHealAmount(world: SimWorld, partner: number): number {
  const s = world.state;
  const hp = s.hp[partner] ?? 0;
  const max = s.maxHp[partner] ?? 0;
  const pm = hp * 1000 > max * SUPPORT_HEAL_HALVE_ABOVE_PM ? SUPPORT_HEAL_PM >> 1 : SUPPORT_HEAL_PM;
  const raw = Math.trunc((max * pm * healFactorPm(s, partner)) / 1_000_000);
  return Math.max(0, Math.min(raw, (s.restCap[partner] ?? 0) - hp));
}

export function castBenchHeal(world: SimWorld, sink: EventSink, team: number): void {
  const s = world.state;
  const id = controlledId(world, team);
  if (id < 0 || !pending(s, team, Press.elemental) || !inFight(s) || !isFree(s, id) || isSilenced(s, id)) return;
  if (!isBenchHealChord(world, team)) return;
  const target = partnerId(world, team);
  const g = now(s);
  if (g < supportReadyAt(s, team) || benchHealAmount(world, target) <= 0) return;
  if (magicOn(s) && trySpell(world, team, MagicSpell.Heal) === MAGIC_REFUSED) return; // magic before the support pool
  if (startSupport(world, team, SUPPORT_HEAL_COOLDOWN_TICKS) !== SupportResult.ok) return;
  const amount = benchHealAmount(world, target);
  s.hp[target] = (s.hp[target] ?? 0) + amount;
  s.arcade[id * ARCADE_E + ArcadeE.supportCastUntil] = g + SUPPORT_CAST_TICKS;
  applyOt(world, sink, id, target, OtKind.mending);
  usePress(s, team, Press.elemental);
  sink.emit(target, SimEventKind.otPulse, { id: target, status: StatusId.mending, amount, source: id, heal: 1 });
}
