import {
  DASH_ATTACK_CANCEL_FROM, DASH_CANCEL_TICKS, DASH_COOLDOWN_TICKS, DASH_CURVE_SUM_PM, DASH_RECOVERY_TICKS, DASH_SPEED_MULT,
  DASH_TICKS, METER_PERFECT_DODGE, ROLL_COOLDOWN_TICKS, SUPER_JUMP_ENABLED, SUPER_JUMP_SPEED_MULT_PM, ROLL_ENABLED, ROLL_LAND_PX, ROLL_MAX_PX, ROLL_TRIGGER_PX,
} from '../../../data/arcade';
import { superJumpCooldownTicks } from '../../../data/arcade-super-jump';
import { DIR8_X, DIR8_Y, dir8FromSigns } from '../../../math/dir8';
import { now } from '../../clock';
import { Cmd, cmdAxisX, cmdAxisY, hasCmd, type Command } from '../../commands';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { walkSpeed } from '../debuffs';
import { controlledId } from '../movement';
import { castDir } from './aim';
import { isRooted } from './snag';
import { isStillCast } from './still-cast';
import { STILL_CAST_ENABLED } from '../../arcade-numbers';
import { isRunning, runDirection } from './run-move';
import { pending, Press, usePress } from './buffer';
import { gainMeter } from './meter';
import { dashTick, isDashInvulnerable, isFree, isRoll, isSuperJump } from './stun';

/**
 * Starts `team`'s dash (FUN-DESIGN 2.7) on a pending dash press (a `Cmd.dash` edge or a double tap, buffered like the
 * attacks) when the controlled character is free (`isFree`), its dash is ready and it is out of cast recovery, or its
 * team confirmed a hit 0..DASH_CANCEL_TICKS game ticks ago (the dash cancel: the recovery ends now). The dash runs
 * along the held direction, else the aim (facing and aim are left to movement), at DASH_SPEED_MULT x `speed` (in
 * `vx`/`vy`; movement steps it). Emits `dashed {dir}`. Called by the `input` slot on unfrozen ticks, team 0 first.
 */
export function startDash(world: SimWorld, sink: EventSink, team: number, raw: Command, still: boolean = STILL_CAST_ENABLED): void {
  const s = world.state;
  const id = controlledId(world, team);
  const e = id * ARCADE_E;
  const g = now(s);
  if (id < 0 || !pending(s, team, Press.dash) || g < (s.arcade[e + ArcadeE.dashReadyAt] ?? 0) || !isFree(s, id) || isRooted(s, id) || isStillCast(s, id, still)) return;
  const cancel = ((s.flags[id] ?? 0) & EntityFlag.frozen) !== 0;
  const confirm = s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.confirmTick] ?? 0;
  if (cancel && (confirm === 0 || g + 1 - confirm > DASH_CANCEL_TICKS)) return;
  s.flags[id] = (s.flags[id] ?? 0) & ~EntityFlag.frozen;
  const held = dir8FromSigns(cmdAxisX(raw), cmdAxisY(raw));
  const foe = controlledId(world, 1 - team);
  const run = foe >= 0 && isRunning(s, id) ? runDirection(world, id, foe) : -1; // a dash in a run goes the run's way (FUN-DESIGN 2.29)
  const dir = run >= 0 ? run : held >= 0 ? held : castDir(s, id);
  const jump = SUPER_JUMP_ENABLED && run < 0 && hasCmd(raw, Cmd.up) && hasCmd(raw, Cmd.down); // the up+down chord (see SUPER_JUMP_ENABLED)
  const speed = jump ? (walkSpeed(s, id) * DASH_SPEED_MULT * SUPER_JUMP_SPEED_MULT_PM) / 1000 : walkSpeed(s, id) * DASH_SPEED_MULT;
  s.vx[id] = (DIR8_X[dir] ?? 0) * speed;
  s.vy[id] = (DIR8_Y[dir] ?? 0) * speed;
  const roll = !jump && held >= 0 && run < 0 ? rollTravel(s, id, foe, DIR8_X[dir] ?? 0) : 0;
  if (roll > 0) s.vx[id] = ((DIR8_X[dir] ?? 0) * roll * 1000) / DASH_CURVE_SUM_PM; // a roll covers `roll` px along x
  s.arcade[e + ArcadeE.dashUntil] = g + DASH_TICKS;
  s.arcade[e + ArcadeE.rollMark] = jump ? -(g + DASH_TICKS) : roll > 0 ? g + DASH_TICKS : 0; // negated end marks a super jump
  s.arcade[e + ArcadeE.dashReadyAt] = g + (jump ? superJumpCooldownTicks(s.defId[id] ?? 0) : roll > 0 ? ROLL_COOLDOWN_TICKS : DASH_COOLDOWN_TICKS);
  s.arcade[e + ArcadeE.dashDodged] = 0;
  usePress(s, team, Press.dash);
  sink.emit(id, SimEventKind.dashed, { dir });
}

/**
 * The x travel in px of a roll for `id` dashing along x sign `dx` (-1, 0 or 1) at `foe`, 0 when it is a plain dash: the
 * roll needs ROLL_ENABLED, an x component toward the foe and the foe's box within ROLL_TRIGGER_PX along x. It ends
 * ROLL_LAND_PX beyond the foe's far edge, at most ROLL_MAX_PX of travel (FUN-DESIGN 2.7).
 */
function rollTravel(s: SimState, id: number, foe: number, dx: number): number {
  if (!ROLL_ENABLED || foe < 0 || dx === 0) return 0;
  const x = s.x[id] ?? 0;
  const w = s.w[id] ?? 0;
  const fx = s.x[foe] ?? 0;
  const fw = s.w[foe] ?? 0;
  if ((fx + fw / 2 > x + w / 2 ? 1 : -1) !== dx) return 0;
  const gap = dx > 0 ? fx - (x + w) : x - (fx + fw);
  if (gap > ROLL_TRIGGER_PX) return 0;
  const far = dx > 0 ? fx + fw + ROLL_LAND_PX - x : x + w - (fx - ROLL_LAND_PX); // the hero ends fully clear of the foe
  return Math.min(Math.max(far, 1), ROLL_MAX_PX);
}

/**
 * Called when enemy projectile `id` overlaps invulnerable `target` (and passes through): a perfect dodge when `target`
 * is on its invulnerable dash ticks, once per dash: `perfectDodge {projectile}` and METER_PERFECT_DODGE for the dodger.
 * A melee swing (`melee`, `id` is the swing) counts too and also readies the dodger's dash again at once.
 */
export function checkPerfectDodge(s: SimState, sink: EventSink, id: number, target: number, melee = false): void {
  const flag = target * ARCADE_E + ArcadeE.dashDodged;
  if (!isDashInvulnerable(s, target) || s.arcade[flag] !== 0) return;
  s.arcade[flag] = 1;
  sink.emit(target, SimEventKind.perfectDodge, { projectile: id });
  gainMeter(s, sink, target, s.team[target] ?? 0, METER_PERFECT_DODGE);
  // Dodging a melee swing refunds the dash (a dodge into a counter, SIM_VERSION 50).
  if (melee) s.arcade[target * ARCADE_E + ArcadeE.dashReadyAt] = now(s);
}

/**
 * The dash-to-attack cancel (FUN-DESIGN 2.7): from dash tick DASH_ATTACK_CANCEL_FROM on, a pending primary or secondary
 * press (buffered, so one made earlier in the dash counts) ends `team`'s dash and its recovery at once; the cast
 * systems then see a free hero this same tick. The dash cooldown is unchanged. Called by the `input` slot on unfrozen ticks.
 */
export function cancelDashIntoAttack(world: SimWorld, team: number): void {
  const s = world.state;
  const id = controlledId(world, team);
  if (id < 0 || dashTick(s, id) < DASH_ATTACK_CANCEL_FROM || isRoll(s, id) || isSuperJump(s, id)) return; // a roll or super jump cannot cancel into an attack
  if (!pending(s, team, Press.primary) && !pending(s, team, Press.secondary)) return;
  s.arcade[id * ARCADE_E + ArcadeE.dashUntil] = now(s) - DASH_RECOVERY_TICKS;
  s.vx[id] = 0;
  s.vy[id] = 0;
}
