import { arcadePlayfield } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { RoundPhase } from '../../data/arcade';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, ObservationView } from '../agent';
import { ARCADE_AI_BENCH_HEAL_ON, ARCADE_AI_BENCH_HEAL_SKIP, benchHealSensible, ARCADE_AI_KIT_CORNER_FOE_PX, ARCADE_AI_KIT_CORNER_PX, ARCADE_AI_KIT_HEAL_BELOW_PM, ARCADE_AI_KIT_HIDE_PX, ARCADE_AI_KIT_HOP_PX, ARCADE_AI_KIT_OMNI_PX, ARCADE_AI_LOOKAHEAD, centreDist, cleanseSensible, elementalSensible, soonestShot, type ArcadeAiLevel, type KitKind } from './arcade-ai';
import { Mem, type Memory } from './arcade-memory';
import { ARCADE_AI_STALE_TICKS } from './arcade-steer';

/** Kit, elemental and Cleanse presses of the Arcade scripted AI (split from arcade.ts, no logic change). */

/**
 * Kit use (C1): the Classic AI presses every ready secondary and never a non-attack primary, so a ring, a heal, a hop or an armour
 * went off at random. Here each is gated on its moment (see KitKind) and, for the ones that need the foe near, pressed when
 * it is; no draw, no memory. Dash, guard, super, charge and trap commands, the Snag slot and a stunned or frozen hero are left alone.
 */
export function kitUse(kit: readonly [KitKind, KitKind], mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || (kit[0] === 'none' && kit[1] === 'none')) return cmd;
  // A stale fight (no HP change for ARCADE_AI_STALE_TICKS) gets the Classic AI's presses back: a gated kit must never hold a stalemate.
  if (view.tick - mem[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS) return cmd;
  const far = Math.abs(opp.x - self.x) + Math.abs(opp.y - self.y);
  const threat = soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined;
  const field = arcadePlayfield();
  const cornered =
    self.x - field.x < ARCADE_AI_KIT_CORNER_PX || field.x + field.w - (self.x + self.w) < ARCADE_AI_KIT_CORNER_PX ||
    self.y - field.y < ARCADE_AI_KIT_CORNER_PX || field.y + field.h - (self.y + self.h) < ARCADE_AI_KIT_CORNER_PX;
  const busy = (cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap)) !== 0;
  const can = a.selfStun === 0 && !a.superActive && (self.flags & EntityFlag.frozen) === 0 && !busy && a.phase === RoundPhase.fight;
  let out = cmd;
  for (let slot = 0; slot < 2; slot++) {
    const kind = kit[slot];
    if (kind === undefined || kind === 'none' || slot === a.snagSlot) continue;
    const bit = slot === 0 ? Cmd.primary : Cmd.secondary;
    const want =
      kind === 'omni' ? far < ARCADE_AI_KIT_OMNI_PX
      : kind === 'heal' ? self.hp * 1000 < ARCADE_AI_KIT_HEAL_BELOW_PM * self.maxHp && !threat
      : kind === 'hop' ? far < ARCADE_AI_KIT_HOP_PX || (cornered && far < ARCADE_AI_KIT_CORNER_FOE_PX)
      : far < ARCADE_AI_KIT_HIDE_PX;
    if (!want) out &= ~bit;
    else if (can && kind !== 'heal' && (view.cooldowns[slot] ?? 1) === 0) out |= bit;
  }
  return out;
}

/**
 * The elemental press (FUN-DESIGN 2.24, `elementalSensible`): in the fight, free (not stunned, not in its super, not
 * frozen) and a fresh press (the bit was up last tick, so a held bit never swallows the edge). It rides on any command.
 */
export function elemental(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView): boolean {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || a.phase !== RoundPhase.fight || (a.prevCmd & Cmd.elemental) !== 0) return false;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return false;
  return elementalSensible(level, a, (self.hp * 1000) / self.maxHp, centreDist(self, opp));
}

/** The common Cleanse press (`cleanseSensible`): in the fight, free, and a fresh press (the bit was up last tick). */
export function cleanse(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView): boolean {
  const self = view.self;
  if (self === undefined || a.phase !== RoundPhase.fight || (a.prevCmd & Cmd.cleanse) !== 0) return false;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return false;
  return cleanseSensible(level, a, (self.hp * 1000) / self.maxHp);
}

/**
 * The bench heal press (support slice B): `Cmd.down` with a fresh elemental press heals the bench partner. Only on a free,
 * safe hero (no shot within ARCADE_AI_LOOKAHEAD, foe far, foe not stunned), when the partner is below half HP and the
 * support pool is ready. Returns the extra bits to OR in (0: none).
 */
export function benchHeal(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, on: boolean = ARCADE_AI_BENCH_HEAL_ON, skip: readonly string[] = ARCADE_AI_BENCH_HEAL_SKIP): number {
  const self = view.self;
  const opp = view.opponent;
  if (!on || self === undefined || opp === undefined || (a.selfHero !== undefined && skip.includes(a.selfHero)) || a.phase !== RoundPhase.fight || (a.prevCmd & Cmd.elemental) !== 0) return 0;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return 0;
  const threat = soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined;
  return benchHealSensible(level, a, centreDist(self, opp), threat) ? Cmd.elemental | Cmd.down : 0;
}
