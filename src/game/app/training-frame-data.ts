import { ALL_ABILITIES, DASH_TICKS, type RenderView } from '@core/index';
import type { FrameData } from './training-panel-model';

/**
 * Frame data of the move the player just cast, for the Training panel's readout. View only: it reads the action bar and the
 * ability data tables, never the sim. Mapping (ticks, 50 Hz): startup = the ability's `delayAfterAttackTicks` (0 if none);
 * active = its `durationTicks` (1 for an instant projectile or melee); recovery = the rest of the slot's cooldown, so the
 * total is the cooldown (at least startup + active). An estimate for readability, not a per-frame sim trace.
 */
export function frameDataFor(sprite: string, cooldownTicks: number): FrameData | undefined {
  const def = ALL_ABILITIES.find((d) => d.sprite === sprite);
  if (!def) return undefined;
  const startup = def.delayAfterAttackTicks ?? 0;
  const active = Math.max(1, def.durationTicks ?? 1);
  return { startup, active, recovery: Math.max(0, cooldownTicks - startup - active), startupKnown: def.delayAfterAttackTicks !== undefined };
}

/** A readout with the move's name; `team` is the side that cast it (0 the player, 1 the practice foe). */
export interface CastFrameData extends FrameData {
  readonly label: string;
  readonly team: number;
}

/**
 * Dash and Guard are not ability-table moves, so their phases come from FUN-DESIGN 2.7 / 2.8 (src/core/data/arcade.ts;
 * only DASH_TICKS is exported from core, the rest are mirrored here and pinned by a test against the data file).
 * Dash: startup = ticks before the invulnerable window (DASH_INVULN_FROM - 1), active = the invulnerable ticks
 * (DASH_INVULN_FROM..DASH_INVULN_TO), recovery = the rest of the dash plus DASH_RECOVERY_TICKS.
 * Guard: startup 0, active = the parry window (PARRY_TICKS), recovery = PARRY_LOCK_TICKS (the lock a missed parry costs).
 */
export const DASH_PHASES = { invulnFrom: 2, invulnTo: 7, recovery: 6 } as const;
export const GUARD_PHASES = { parryTicks: 8, parryLock: 20 } as const;

export function dashFrameData(): FrameData {
  const startup = DASH_PHASES.invulnFrom - 1;
  const active = DASH_PHASES.invulnTo - DASH_PHASES.invulnFrom + 1;
  return { startup, active, recovery: DASH_TICKS + DASH_PHASES.recovery - startup - active, startupKnown: true };
}

export function guardFrameData(): FrameData {
  return { startup: 0, active: GUARD_PHASES.parryTicks, recovery: GUARD_PHASES.parryLock, startupKnown: true };
}

/**
 * Watches one team's action bar (default team 0, the player; team 1 is the practice foe): a slot whose ready tick moved
 * forward was just cast (the first sight only records it), as was the Capture slot. Dash (its ready time jumps up) and
 * Guard (the guarding flag rises) come from the Arcade read-outs of the team's active character.
 */
export class LastCastTracker {
  private readonly seen = new Map<string, number>();

  constructor(private readonly team = 0) {}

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
    if (ar && id >= 0) {
      // Keyed by the character too, so a tag swap is a first sight, not a cast.
      if (note(`dash:${String(id)}`, ar.dashIn(id))) out = { ...dashFrameData(), label: 'Dash', team: this.team };
      if (note(`guard:${String(id)}`, ar.guarding(id) ? 1 : 0)) out = { ...guardFrameData(), label: 'Guard', team: this.team };
    }
    return out;
  }
}
