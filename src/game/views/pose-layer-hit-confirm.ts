import type { SimEvent } from '@core/index';
import { poseHoldMs } from '../fx/hit-feel';
import { smoothKindForDef } from '../fx/ability-smooth';
import { SLOTS, type PoseClock } from './pose-layer-types';
import type { PoseMelee } from './pose-melee';
import type { PoseSlots } from './pose-slots';
import { HURRICANE_REPEAT_MS, LUNGE_HOLD_MS } from './pose-layer-consts';

/** What a hit confirm asks the layer to do next: start the target's hurt pose. */
interface HurtRequest {
  readonly slot: number;
  readonly dir: number;
  readonly power: number;
}

/**
 * The `hitConfirmed` bookkeeping: extends the render-side hit-stop, records the hurricane / grab / strike marks on the
 * melee state and returns the hurt pose to start on the target. Sides are read from where the heroes were last drawn; a
 * blow can land on the tick its attacker tags in, before any frame drew it, so then `readSimX` (which fills `s.simX`)
 * places both by the sim instead. Mutates `clk.holdMs`, `abil` and, through `readSimX`, `s.simX` only.
 */
export function confirmHit(e: SimEvent, s: PoseSlots, clk: PoseClock, abil: PoseMelee, readSimX?: () => void): HurtRequest {
  const t = (e['target'] ?? -1) & (SLOTS - 1);
  const a = (e['attacker'] ?? e.sourceId) & (SLOTS - 1);
  const kind = smoothKindForDef(e['ability'] ?? -1);
  // Hurricane pulses 2..: a repeat hit from the same hurricane keeps the sim running (no pose hold); a lunge holds a touch longer.
  const repeat = kind === 'spin' && clk.fxMs - (abil.hurriAt[a] ?? -1e9) < HURRICANE_REPEAT_MS;
  if (kind === 'spin') abil.hurriAt[a] = clk.fxMs;
  const base = repeat ? 0 : poseHoldMs(e['strength'] ?? 0, clk.reduced);
  clk.holdMs = Math.max(clk.holdMs, base + (kind === 'lunge' && !clk.reduced ? LUNGE_HOLD_MS : 0));
  let x = s.lx;
  if (readSimX !== undefined && (s.have[a] !== 1 || s.have[t] !== 1)) {
    readSimX();
    x = s.simX;
  }
  if (kind === 'grab' && !clk.reduced) {
    abil.squeezeAt[t] = clk.fxMs;
    abil.squeezeDir[t] = (x[a] ?? 0) >= (x[t] ?? 0) ? 1 : -1;
  }
  if (!clk.reduced && a !== t) {
    abil.strikeAt[a] = clk.fxMs;
    abil.strikeDir[a] = (x[t] ?? 0) >= (x[a] ?? 0) ? 1 : -1;
  }
  return { slot: t, dir: (x[t] ?? 0) >= (x[a] ?? 0) ? 1 : -1, power: (e['strength'] ?? 0) / 3 };
}
