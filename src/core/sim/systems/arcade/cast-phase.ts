import { CAST_PHASE_TRACE_ENABLED, cooldownTicksFor } from '../../arcade-numbers';
import { now } from '../../clock';
import { cooldownIdx, type SimState } from '../../state';
import { slotAbility } from '../ability-info';
import { ALL_ABILITIES } from '../../../data/abilities-all';

/** Phase of a slot's last cast. Integers so the result can live in Int32 views. */
export const CastPhase = { none: 0, startup: 1, active: 2, recovery: 3 } as const;

/** Result of `castPhase`: the phase and the game ticks since the cast (-1 with phase none). */
export interface CastPhaseInfo {
  readonly phase: number;
  readonly since: number;
}

const NONE: CastPhaseInfo = { phase: CastPhase.none, since: -1 };

/**
 * Cast phase (dark, CAST_PHASE_TRACE_ENABLED): which phase the last cast of `slot` on `id` is in. Read only, no new state: a
 * cast books `abil[cooldown] = castTick + cooldown + 1`, so ticks since the cast are `cooldown + 1 - (abil - now)`.
 * startup = [0, delayAfterAttackTicks), active = the next `durationTicks` (min 1), recovery = the rest of the cooldown.
 * `on` false returns before reading anything.
 */
export function castPhase(s: SimState, id: number, slot: number, on: boolean = CAST_PHASE_TRACE_ENABLED): CastPhaseInfo {
  if (!on) return NONE;
  const def = ALL_ABILITIES.find((d) => d.id === slotAbility(s, id, slot));
  if (def === undefined) return NONE;
  const cd = cooldownTicksFor(def, true);
  const since = cd + 1 - ((s.abil[cooldownIdx(id, slot)] ?? 0) - now(s));
  if (since < 0 || since > cd) return NONE;
  const startup = def.delayAfterAttackTicks ?? 0;
  const active = Math.max(1, def.durationTicks ?? 1);
  if (since < startup) return { phase: CastPhase.startup, since };
  if (since < startup + active) return { phase: CastPhase.active, since };
  return { phase: CastPhase.recovery, since };
}
