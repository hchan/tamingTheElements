import { describe, expect, it } from 'vitest';
import { traceTable } from '../../tools/gen/gen-frame-trace';
import { FRAME_TRACE, type TraceRow } from '../../src/game/app/training-frame-trace.generated';

describe('frame trace generator', () => {
  it('regenerating reproduces the committed buff rows (deterministic)', () => {
    const t = traceTable();
    const rows = Object.entries(FRAME_TRACE as Record<string, TraceRow>).filter(([, r]) => r.spawn < 0 && r.hit < 0 && r.buff >= 0);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const [sprite, row] of rows) expect(t[sprite]).toEqual(row);
  });
});
