import { cooldownTicksFor } from '../../arcade-numbers';
import { now } from '../../clock';
import { cooldownIdx, type SimState } from '../../state';
import { slotAbility } from '../ability-info';
import { ALL_ABILITIES } from '../../../data/abilities-all';

/**
 * Cast root (dark, STILL_CAST_ENABLED): true while `on` and `id` cast an ability with `stillCastTicks` fewer than that many
 * game ticks ago. No new state: a cast books `abil[cooldown] = castTick + cooldown + 1`, so the ticks since the cast are
 * `cooldown + 1 - (abil - now)`. Integer maths only; `on` false returns before reading anything.
 */
export function isStillCast(s: SimState, id: number, on: boolean): boolean {
  if (!on) return false;
  const g = now(s);
  for (let slot = 0; slot < 2; slot++) {
    const def = ALL_ABILITIES.find((d) => d.id === slotAbility(s, id, slot));
    const n = def?.stillCastTicks ?? 0;
    if (def === undefined || n <= 0) continue;
    const since = cooldownTicksFor(def, true) + 1 - ((s.abil[cooldownIdx(id, slot)] ?? 0) - g);
    if (since >= 0 && since < n) return true;
  }
  return false;
}
