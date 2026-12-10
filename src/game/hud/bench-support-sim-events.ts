/**
 * Pure mapper from real sim events onto the HUD's `RawBenchSupport` (support slice E, view only). Reads only what the
 * sim emits today and what the support slices are expected to add, each optional so a missing field is skipped, never guessed:
 *  - `otPulse` with `heal: 1`: a heal tick on `id` (amount = HP healed).
 *  - `cleanse` with a numeric `target` (the partner cast): statuses removed (`cleared`), plus a boost marker when `boost` > 0 (the entry boost it armed on the partner). A self cleanse has no target and maps to nothing.
 *  - `tagIn` with a numeric `boost` > 0 and a `target`: percent boost on that hero.
 * `resolve` says which bench slot an entity id holds (undefined when it is not benched), so effects on the active hero are dropped.
 * No Phaser, no DOM, no sim state.
 */
import { SimEventKind } from '@core/index';
import type { RawBenchSupport } from './bench-support-events';

/** The event fields read (a `SimEvent` fits). */
interface SupportSimEventLike {
  readonly kind: number;
  readonly tick: number;
  readonly id?: number;
  readonly amount?: number;
  readonly heal?: number;
  readonly target?: number;
  readonly cleared?: number;
  readonly boost?: number;
}

export interface BenchSlotRef {
  readonly team: number;
  readonly benchSlot: number;
}

export type BenchSlotResolver = (entityId: number) => BenchSlotRef | undefined;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function simEventsToBenchSupport(events: readonly SupportSimEventLike[], resolve: BenchSlotResolver): RawBenchSupport[] {
  const out: RawBenchSupport[] = [];
  const add = (e: SupportSimEventLike, entity: number | undefined, effect: string, value: number | undefined): void => {
    if (entity === undefined || value === undefined || !isNum(value)) return;
    const ref = resolve(entity);
    if (ref) out.push({ tick: e.tick, team: ref.team, benchSlot: ref.benchSlot, effect, value });
  };
  for (const e of events) {
    if (e.kind === SimEventKind.otPulse) {
      if (e.heal === 1) add(e, e.id, 'heal', e.amount);
    } else if (e.kind === SimEventKind.cleanse) {
      if (isNum(e.target)) {
        add(e, e.target, 'cleanse', e.cleared);
        if (isNum(e.boost) && e.boost > 0) add(e, e.target, 'boost', e.boost);
      }
    } else if (e.kind === SimEventKind.tagIn) {
      if (isNum(e.target) && isNum(e.boost) && e.boost > 0) add(e, e.target, 'boost', e.boost);
    }
  }
  return out;
}
