import {
  APOCALYPSE_DAMAGE_PM, APOCALYPSE_ENABLED, APOCALYPSE_USED_FLAG, APOCALYPSE_WINDOW_TICKS, HitStopCause, METER_MAX,
  RoundPhase, SUPER_FREEZE_TICKS, SUPER_INVULN_AFTER_TICKS,
} from '../../../data/arcade';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag, EntityKind, MAX_ENTITIES, type SimState,
} from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { usePress, Press } from './buffer';
import { isSilenced } from './cc-state';
import { hitStop } from './hit';
import { meterOf, spendMeter } from './meter';
import { canAct, isInvulnerable } from './stun';

/** Live since SIM_VERSION 178: the Apocalypse needs the Super button held APOCALYPSE_HOLD_TICKS game ticks (arcade/super.ts) instead of a press. */
export const APOCALYPSE_HOLD_ENABLED: boolean = true;
export const APOCALYPSE_HOLD_TICKS = 30;

const worldInt = (s: SimState, f: number): number => s.arcade[ARCADE_WORLD_BASE + f] ?? 0;
const usedIndex = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.pressUsed;

/** True while Super is the Apocalypse for `team`: flag on, fight phase of a normal round with the timer in the window, full meter, not used this round. */
export function apocalypseOpen(s: SimState, team: number): boolean {
  if (!APOCALYPSE_ENABLED) return false;
  const left = worldInt(s, ArcadeW.roundTimer);
  if (worldInt(s, ArcadeW.phase) !== RoundPhase.fight || worldInt(s, ArcadeW.sudden) !== 0) return false;
  if (left <= 0 || left > APOCALYPSE_WINDOW_TICKS) return false;
  return meterOf(s, team) >= METER_MAX && ((s.arcade[usedIndex(team)] ?? 0) & APOCALYPSE_USED_FLAG) === 0;
}

/** True when `team` may call the Apocalypse now: it is open and the controlled hero can act. */
export function apocalypseReady(world: SimWorld, team: number): boolean {
  const s = world.state;
  if (!apocalypseOpen(s, team)) return false;
  const caster = controlledId(world, team);
  return caster >= 0 && canAct(world, caster) && !isSilenced(s, caster);
}

/**
 * Casts `team`'s Apocalypse (call only after `apocalypseReady`): spends the whole meter, marks it used for the round, freezes
 * the game SUPER_FREEZE_TICKS with the caster invulnerable (as a Super), and takes APOCALYPSE_DAMAGE_PM of max life from every
 * living enemy (benched ones too; translucent or invulnerable ones are missed), never below 1 HP. No meter, combo or KO.
 * Emits `apocalypse {caster, hits}`.
 */
export function castApocalypse(world: SimWorld, sink: EventSink, team: number): void {
  const s = world.state;
  const caster = controlledId(world, team);
  spendMeter(s, sink, caster, team, METER_MAX);
  s.arcade[usedIndex(team)] = (s.arcade[usedIndex(team)] ?? 0) | APOCALYPSE_USED_FLAG;
  usePress(s, team, Press.super);
  let hits = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const f = s.flags[id] ?? 0;
    if ((f & EntityFlag.alive) === 0 || (f & EntityFlag.dead) !== 0 || s.kind[id] !== EntityKind.character || s.team[id] === team) continue;
    if ((f & EntityFlag.translucent) !== 0 || isInvulnerable(s, id)) continue;
    const hp = s.hp[id] ?? 0;
    const dmg = Math.min(Math.floor(((s.maxHp[id] ?? 0) * APOCALYPSE_DAMAGE_PM) / 1000), hp - 1);
    if (dmg <= 0) continue;
    s.hp[id] = hp - dmg;
    hits++;
  }
  const g = now(s);
  const inv = caster * ARCADE_E + ArcadeE.invulnUntil;
  s.arcade[inv] = Math.max(s.arcade[inv] ?? 0, g + 1 + SUPER_INVULN_AFTER_TICKS);
  sink.emit(caster, SimEventKind.apocalypse, { caster, hits });
  hitStop(world, sink, caster, SUPER_FREEZE_TICKS, HitStopCause.super);
}
