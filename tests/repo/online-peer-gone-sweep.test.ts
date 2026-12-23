import { describe, expect, it } from 'vitest';
import { DISCONNECT_GRACE_MS } from '../../src/core/relay/constants';
import { harness } from '../../src/core/relay/core-harness';
import { sweepPastGrace, type SweepRig } from '../e2e/helpers/peer-gone-sweep';

// online-peer-gone-sweep-race-1223: the e2e rig skews the relay clock and sweeps once; a close the relay records after the skew restarts the grace and that sweep emits nothing.
function rigOf(h: ReturnType<typeof harness>): SweepRig {
  const base = h.clock.t;
  let skew = 0;
  return {
    sweep: () => h.core.sweep(h.ctx),
    events: h.events,
    get skewMs() { return skew; },
    set skewMs(v: number) { skew = v; h.clock.t = base + v; },
  };
}
const gone = (h: ReturnType<typeof harness>): number => h.events.filter((e) => e.kind === 'peer-gone').length;

describe('sweepPastGrace', () => {
  it('a single skew and sweep misses a close recorded after the skew (the old spec)', async () => {
    const h = harness();
    await h.start();
    const rig = rigOf(h);
    rig.skewMs += DISCONNECT_GRACE_MS + 1000;
    await h.core.handleClose('a', h.ctx); // reaches the relay late: stamped with the skewed time
    await h.core.sweep(h.ctx);
    expect(gone(h)).toBe(0);
  });

  it('repeats the skew and sweep until the late close is past its grace', async () => {
    const h = harness();
    await h.start();
    const rig = rigOf(h);
    let closed = false;
    const sweep = rig.sweep;
    const late: SweepRig = {
      sweep: async () => {
        if (!closed) { closed = true; await h.core.handleClose('a', h.ctx); } // the close lands after round 1's skew
        await sweep();
      },
      events: rig.events,
      get skewMs() { return rig.skewMs; },
      set skewMs(v: number) { rig.skewMs = v; },
    };
    expect(await sweepPastGrace(late, 5, 0)).toBe(2);
    expect(gone(h)).toBe(1);
  });

  it('a close recorded before the skew is found in round 1', async () => {
    const h = harness();
    await h.start();
    const rig = rigOf(h);
    await h.core.handleClose('a', h.ctx);
    expect(await sweepPastGrace(rig, 5, 0)).toBe(1);
  });

  it('throws when nobody disconnected', async () => {
    const h = harness();
    await h.start();
    await expect(sweepPastGrace(rigOf(h), 2, 0)).rejects.toThrow('no peer-gone');
  });
});
