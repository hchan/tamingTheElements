/**
 * Pure adapter from the sim's bench support events onto the HUD's `BenchSupportEvent` (support slice E, mapping).
 * The sim does not emit bench support events yet (2026-11-29: only the generic `cleanse` and `patchHeal` kinds exist, neither
 * targets a bench slot), so this is written against the event shape the idea describes: a tick, a team, a bench slot, an effect
 * (heal, boost, cleanse) and an amount. When the sim slices land, only `RawBenchSupport` and `RAW_EFFECTS` need to follow them.
 * No Phaser, no DOM, no sim state.
 */
import type { BenchSupportEvent, SupportKind } from './bench-support-markers';

/** The assumed sim-side shape of one support effect landing on a benched hero. */
export interface RawBenchSupport {
  readonly tick: number;
  readonly team: number;
  readonly benchSlot: number;
  readonly effect: string;
  /** HP for heal, percent for boost, statuses removed for cleanse. */
  readonly value: number;
}

const RAW_EFFECTS: Readonly<Record<string, SupportKind>> = { heal: 'heal', boost: 'boost', cleanse: 'cleanse' };

/** Maps raw events to HUD events in tick order. Unknown effects, bad slots and empty amounts (<= 0 or not finite) are dropped; amounts are rounded. */
export function toBenchSupportEvents(raw: readonly RawBenchSupport[]): BenchSupportEvent[] {
  const out: BenchSupportEvent[] = [];
  for (const r of raw) {
    const kind = Object.hasOwn(RAW_EFFECTS, r.effect) ? RAW_EFFECTS[r.effect] : undefined;
    if (kind === undefined) continue;
    if (!Number.isInteger(r.benchSlot) || r.benchSlot < 0 || !Number.isFinite(r.value)) continue;
    const amount = Math.round(r.value);
    if (amount <= 0) continue;
    out.push({ tick: r.tick, team: r.team, slot: r.benchSlot, kind, amount });
  }
  return out.sort((a, b) => a.tick - b.tick);
}
