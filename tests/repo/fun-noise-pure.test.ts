import { describe, expect, it } from 'vitest';
import { noiseRow } from '../../tools/ci/fun-noise-pure';

const gate = { metric: 'm', min: 1, max: 3 };

describe('noiseRow', () => {
  it('computes mean/min/max and band', () => {
    const r = noiseRow(gate, [{ m: 1 }, { m: 2 }, { m: 3 }]);
    expect(r).toEqual({ metric: 'm', band: [1, 3], values: [1, 2, 3], min: 1, mean: 2, max: 3, blocksOut: 0 });
  });
  it('counts blocks outside the band, edges inclusive', () => {
    expect(noiseRow(gate, [{ m: 0.5 }, { m: 1 }, { m: 3 }, { m: 3.5 }]).blocksOut).toBe(2);
  });
  it('treats a missing metric as NaN, counted out of band', () => {
    const r = noiseRow(gate, [{ m: 2 }, {}]);
    expect(r.values[1]).toBeNaN();
    expect(r.blocksOut).toBe(1);
  });
});
