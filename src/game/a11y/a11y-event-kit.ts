import type { SimEvent } from '@core/index';

/** Test helper: builds a SimEvent of `kind` with fixed tick/source/seq and optional extra fields. */
export const ev = (kind: SimEvent['kind'], extra: Record<string, number> = {}): SimEvent => ({
  ...extra,
  tick: 1,
  sourceId: 0,
  kind,
  seq: 0,
});
