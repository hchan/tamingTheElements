import {
  ALL_ABILITIES, superOf, WEATHER_CHARGE_FULL, WEATHER_TICKS, DELAYED_HYPER_ENABLED, DELAYED_HYPER_WINDOW_TICKS, ASSIST_COOLDOWN_TICKS, ASSIST_ENABLED, ASSIST_TABLE, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_TICKS, PARRY_LOCK_TICKS, PARRY_TICKS, ROLL_ENABLED, ROLL_RECOVERY_TICKS, RUN_TICKS, SUPER_JUMP_ENABLED, SUPER_JUMP_RECOVERY_TICKS, TRAP_ARM_TICKS, type RenderView,
} from '@core/index';
import { DASH_COOLDOWN_TICKS } from '@core/lazy-index';
import { WEATHER_NAMES } from '../fx/weather-fx';
import { FRAME_TRACE } from './training-frame-trace.generated';
import type { FrameData } from './training-panel-model';

/**
 * Frame data of the move the player just cast, for the Training panel's readout. View only: it reads the action bar and the
 * ability data tables, never the sim. Mapping (ticks, 50 Hz): startup = the ability's `delayAfterAttackTicks` (0 if none);
 * active = its `durationTicks` (1 for an instant projectile or melee); recovery = the rest of the slot's cooldown, so the
 * total is the cooldown (at least startup + active). A basic attack with a row in the generated trace table (training-frame-trace.generated.ts, a seeded headless duel) uses
 * the measured startup (command to first hit) and ready tick instead; everything else stays an estimate.
 */
export function frameDataFor(sprite: string, cooldownTicks: number): FrameData | undefined {
  const def = ALL_ABILITIES.find((d) => d.sprite === sprite);
  if (!def) return undefined;
  const active = Math.max(1, def.durationTicks ?? 1);
  const traced = FRAME_TRACE[sprite];
  if (traced && traced.hit >= 0 && traced.ready > traced.hit) {
    // Measured (tools/gen/gen-frame-trace.ts): startup = ticks from the command to the first hit; recovery = the rest until ready.
    return { startup: traced.hit, active, recovery: Math.max(0, traced.ready - traced.hit - active), startupKnown: true };
  }
  if (traced && traced.spawn < 0 && traced.hit < 0 && traced.buff >= 0) {
    // Self-buff (no hit event): startup = ticks from the command to the buff or cooldown appearing on the caster.
    const end = traced.ready > traced.buff ? traced.ready : cooldownTicks;
    return { startup: traced.buff, active, recovery: Math.max(0, end - traced.buff - active), startupKnown: true };
  }
  const startup = def.delayAfterAttackTicks ?? 0;
  return { startup, active, recovery: Math.max(0, cooldownTicks - startup - active), startupKnown: def.delayAfterAttackTicks !== undefined };
}

/** A readout with the move's name; `team` is the side that cast it (0 the player, 1 the practice foe). */
interface CastFrameData extends FrameData {
  readonly label: string;
  readonly team: number;
}

/**
 * Dash and Guard are not ability-table moves, so their phases come from FUN-DESIGN 2.7 / 2.8 (src/core/data/arcade.ts;
 * the constants are imported from core).
 * Dash: startup = ticks before the invulnerable window (DASH_INVULN_FROM - 1), active = the invulnerable ticks
 * (DASH_INVULN_FROM..DASH_INVULN_TO), recovery = the rest of the dash plus DASH_RECOVERY_TICKS. The next dash waits for
 * DASH_COOLDOWN_TICKS from the cast, which is longer than the move, so it is named beside the total.
 * Guard: startup 0, active = the parry window (PARRY_TICKS), recovery = PARRY_LOCK_TICKS (the lock a missed parry costs).
 */

export function dashFrameData(): FrameData {
  const startup = DASH_INVULN_FROM - 1;
  const active = DASH_INVULN_TO - DASH_INVULN_FROM + 1;
  return { startup, active, recovery: DASH_TICKS + DASH_RECOVERY_TICKS - startup - active, startupKnown: true, nextAfter: DASH_COOLDOWN_TICKS };
}

/** The core constants the super jump row reads; a parameter so a test can flip them (the defaults are the real data). */
export interface SuperJumpRules {
  readonly enabled: boolean;
  readonly dashTicks: number;
  readonly recoveryTicks: number;
}
const REAL_SUPER_JUMP: SuperJumpRules = { enabled: SUPER_JUMP_ENABLED, dashTicks: DASH_TICKS, recoveryTicks: SUPER_JUMP_RECOVERY_TICKS };

/**
 * Super jump (dash with up+down held, FUN-DESIGN 2.7): no startup, no invulnerability, so the whole DASH_TICKS leap is the
 * active (airborne) part and the recovery is SUPER_JUMP_RECOVERY_TICKS. Undefined while SUPER_JUMP_ENABLED is false (the
 * chord is then a plain dash), so the row is hidden.
 */
export function superJumpFrameData(rules: SuperJumpRules = REAL_SUPER_JUMP): FrameData | undefined {
  if (!rules.enabled) return undefined;
  return { startup: 0, active: rules.dashTicks, recovery: rules.recoveryTicks, startupKnown: true };
}

/** The core constants the roll row reads; a parameter so a test can flip them (the defaults are the real data). */
export interface RollRules {
  readonly enabled: boolean;
  readonly dashTicks: number;
  readonly recoveryTicks: number;
}
const REAL_ROLL: RollRules = { enabled: ROLL_ENABLED, dashTicks: DASH_TICKS, recoveryTicks: ROLL_RECOVERY_TICKS };

/**
 * Roll (dash toward a foe within ROLL_TRIGGER_PX, FUN-DESIGN 2.7): no startup, no invulnerability, no attack cancel, so the
 * whole DASH_TICKS crossing is the active part and the recovery is ROLL_RECOVERY_TICKS. Undefined while ROLL_ENABLED is
 * false (a dash is then never a roll), so the row is hidden.
 */
export function rollFrameData(rules: RollRules = REAL_ROLL): FrameData | undefined {
  if (!rules.enabled) return undefined;
  return { startup: 0, active: rules.dashTicks, recovery: rules.recoveryTicks, startupKnown: true };
}

/** The assist data the assist row reads; a parameter so a test can flip it (the defaults are the real data). */
export interface AssistRules {
  readonly enabled: boolean;
  readonly cooldownTicks: number;
  readonly table: readonly { readonly hero: string; readonly stayTicks: number }[];
}
const REAL_ASSIST: AssistRules = { enabled: ASSIST_ENABLED, cooldownTicks: ASSIST_COOLDOWN_TICKS, table: ASSIST_TABLE };

/**
 * Assist call (FUN-DESIGN 2.31): the hero's move time inside its stay is not tabled, so startup is unknown (`startupKnown`
 * false), active is the hero's `stayTicks` and recovery is what is left of the team cooldown once the partner has left (the
 * sim books the cooldown at the call, so the total is the cooldown). Undefined while the rules have assists off or for an
 * unknown hero, so the row is hidden. Called from training.ts for the Training panel.
 */
export function assistFrameData(hero: string, rules: AssistRules = REAL_ASSIST): FrameData | undefined {
  if (!rules.enabled) return undefined;
  const row = rules.table.find((r) => r.hero === hero);
  if (!row) return undefined;
  return { startup: 0, active: row.stayTicks, recovery: Math.max(0, rules.cooldownTicks - row.stayTicks), startupKnown: false };
}

/** The delayed-hyper data the team hyper row reads (mirrors `src/core/data/arcade-delayed-hyper.ts`). */
export interface TeamHyperRules {
  readonly enabled: boolean;
  readonly windowTicks: number;
}
/** The default rules: the real core `DELAYED_HYPER_*` data, so the row follows the core flag (hidden while it is off). */
const REAL_TEAM_HYPER: TeamHyperRules = { enabled: DELAYED_HYPER_ENABLED, windowTicks: DELAYED_HYPER_WINDOW_TICKS };

/**
 * Team hyper (delayed hyper chain, FUN-DESIGN 2.31 rule 6): the data only tables the chain window, so startup is unknown
 * (`startupKnown` false), active is the window in which the benched hero's hyper may be called and recovery is 0 (none
 * tabled). Undefined while the feature is off, so the row is hidden.
 */
export function teamHyperFrameData(rules: TeamHyperRules = REAL_TEAM_HYPER): FrameData | undefined {
  if (!rules.enabled) return undefined;
  return { startup: 0, active: rules.windowTicks, recovery: 0, startupKnown: false };
}

/**
 * A view copy of core's WEATHER_RECOVERY_TICKS, which core does not export to the app (training-readout-1224.dom.test.ts
 * pins it on the sim): the ticks the caster cannot act after a weather cast.
 */
const WEATHER_RECOVERY = 16;

/** A weather is up from the tick it is cast (startup 0); the caster's recovery runs inside the time it lasts. */
function weatherFrameData(): FrameData {
  return { startup: 0, active: WEATHER_TICKS, recovery: WEATHER_RECOVERY, startupKnown: true, recoveryInActive: true };
}

/**
 * A Super: the game stands still for both sides while it starts and it is live on the first game tick after that, so
 * startup is 0; active is the hero's tabled box time (a tide
 * has none, it runs until it leaves the arena) and the caster is free when the box ends, so recovery is 0. The action bar does
 * not move for a Super, so the caller learns of the cast from the sim event (`tte:sim-event`, kind `super`).
 */
export function superFrameData(hero: string): FrameData & { readonly label: string } {
  const { name, active } = superOf(hero);
  return { label: name, startup: 0, active, recovery: 0, startupKnown: true, ...(active === 0 ? { activeKnown: false } : {}) };
}

/** Cleanse is instant (active 1, as any instant move) and the rest of its lock is the recovery, as for an ability slot. */
function cleanseFrameData(lockTicks: number): FrameData {
  return { startup: 0, active: 1, recovery: Math.max(0, lockTicks - 1), startupKnown: true };
}

export function guardFrameData(): FrameData {
  return { startup: 0, active: PARRY_TICKS, recovery: PARRY_LOCK_TICKS, startupKnown: true };
}

/**
 * Watches one team's action bar (default team 0, the player; team 1 is the practice foe): a slot whose ready tick moved
 * forward was just cast (the first sight only records it), as was the Capture slot. Dash (its ready time jumps up),
 * Guard (the guarding flag rises), Cleanse (its ready tick moves; it is on no ability slot) and weather (the team's full charge is spent and a weather starts) come from the Arcade
 * read-outs. A Super is not seen here (`superFrameData`). Charge is not watched: both Training fighters are ranged.
 */
export class LastCastTracker {
  private readonly seen = new Map<string, number>();

  constructor(private readonly team = 0, private readonly jumpRules: SuperJumpRules = REAL_SUPER_JUMP, private readonly rollRules: RollRules = REAL_ROLL) {}

  /** The frame data of a cast seen this call, else undefined (keep showing the previous one). */
  poll(view: RenderView): CastFrameData | undefined {
    const bar = view.actionBar(this.team);
    if (!bar) return undefined;
    let out: CastFrameData | undefined;
    const note = (key: string, value: number): boolean => {
      const prev = this.seen.get(key);
      this.seen.set(key, value);
      return prev !== undefined && value > prev;
    };
    const slots = bar.capture ? [...bar.abilities, bar.capture] : bar.abilities;
    slots.forEach((slot, i) => {
      if (!note(`${String(i)}:${slot.sprite}`, slot.readyTick)) return;
      const fd = frameDataFor(slot.sprite, slot.cooldownTicks);
      if (fd) out = { ...fd, label: slot.sprite, team: this.team };
    });
    const ar = view.arcade();
    const id = ar?.active(this.team) ?? -1;
    const el = bar.elemental;
    // Keyed by the character (its elemental differs), so a tag swap is a first sight, not a cast.
    if (el && note(`elem:${String(id)}`, el.readyTick)) {
      const active = Math.min(el.cooldownTicks, Math.max(0, el.activeUntil - (el.readyTick - el.cooldownTicks)));
      out = { startup: 0, active, recovery: el.cooldownTicks - active, startupKnown: false, label: el.name, team: this.team };
    }
    const run = bar.run;
    // Keyed by the character; a run's start lifts activeUntil from 0 (an early stop only clears it), so a tag swap is a first sight.
    if (run && note(`run:${String(id)}`, run.activeUntil)) {
      // The cooldown counts from the run's end (readyTick = end + cooldown), so recovery is the cooldown; the run itself is the boost's `activeTicks` when the match has it, else RUN_TICKS.
      out = { startup: 0, active: run.activeTicks ?? RUN_TICKS, recovery: run.cooldownTicks, startupKnown: false, label: run.away ? 'Run Away' : 'Run Towards', team: this.team };
    }
    if (bar.trap && note('trap', bar.trap.readyTick)) {
      const startup = Math.min(TRAP_ARM_TICKS, bar.trap.cooldownTicks);
      out = { startup, active: 0, recovery: bar.trap.cooldownTicks - startup, startupKnown: true, label: 'Trap', team: this.team };
    }
    if (ar) {
      // Both are noted every poll (no short circuit), so neither falls behind.
      const spent = note('weatherSpent', WEATHER_CHARGE_FULL - ar.weatherCharge[this.team as 0 | 1]);
      const started = note('weatherLeft', ar.weatherLeft);
      if (spent && started) out = { ...weatherFrameData(), label: `${WEATHER_NAMES[ar.weather - 1] ?? ''} weather`, team: this.team };
    }
    if (ar && id >= 0) {
      // Keyed by the character too, so a tag swap is a first sight, not a cast.
      if (note(`dash:${String(id)}`, ar.dashIn(id))) {
        const jump = this.jumpRules.enabled && ar.superJump(id) ? superJumpFrameData(this.jumpRules) : undefined;
        const roll = this.rollRules.enabled && ar.roll(id) ? rollFrameData(this.rollRules) : undefined;
        out = jump ? { ...jump, label: 'Super jump', team: this.team } : roll ? { ...roll, label: 'Roll', team: this.team } : { ...dashFrameData(), label: 'Dash', team: this.team };
      }
      if (note(`guard:${String(id)}`, ar.guarding(id) ? 1 : 0)) out = { ...guardFrameData(), label: 'Guard', team: this.team };
      const cleanseReady = view.gameClock?.cleanseReadyAt(id);
      // The lock is read from the view only while magic is on (the live rule); without it there is no row.
      if (cleanseReady !== undefined && note(`cleanse:${String(id)}`, cleanseReady) && view.magicCleanse) {
        out = { ...cleanseFrameData(view.magicCleanse.lockTicks), label: 'Cleanse', team: this.team };
      }
    }
    return out;
  }
}
