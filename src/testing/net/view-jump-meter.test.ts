import { describe, expect, it, vi } from 'vitest';
import { EntityFlag } from '../../core/sim/state';
import type { LockstepSession } from '../../core/net/session';
import type { SimWorld } from '../../core/sim/world';

interface Fake { id: number; team: number; flags: number; x: number; y: number; px: number; py: number }
let chars: Fake[] = [];

vi.mock('../../core/sim/view', () => ({
  createRenderView: () => ({ forEachCharacter: (visit: (c: Fake) => void) => { for (const c of chars) visit({ ...c }); } }),
}));

const { ViewJumpMeter } = await import('./view-jump');

const alive = EntityFlag.alive;
const mk = (id: number, x: number, flags: number): Fake => ({ id, team: 1, flags, x, y: 0, px: x, py: 0 });
const session = { stats: { rollbacks: 0 }, simTick: 0 } as unknown as LockstepSession;

describe('ViewJumpMeter benched characters', () => {
  it('a benched character far from the active one registers no jump', () => {
    const meter = new ViewJumpMeter({} as SimWorld, 0, 30);
    for (let i = 0; i < 5; i++) {
      chars = [mk(1, 100, alive), mk(2, 1000, alive | EntityFlag.benched)];
      meter.frame(session);
    }
    const r = meter.report();
    expect(r.frames).toBe(4);
    expect(r.rawOver).toBe(0);
    expect(r.rawMax).toBe(0);
  });

  it('keeps a last position per id: a swap to another hero is not a jump', () => {
    const meter = new ViewJumpMeter({} as SimWorld, 0, 30);
    chars = [mk(1, 100, alive), mk(2, 900, alive | EntityFlag.benched)];
    meter.frame(session);
    chars = [mk(1, 100, alive | EntityFlag.benched), mk(2, 900, alive)];
    meter.frame(session);
    expect(meter.report().rawOver).toBe(0);
  });
});
