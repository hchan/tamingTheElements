import { describe, expect, it } from 'vitest';
import * as rc from '../../tools/ci/mq-rc';

const { GATE_CODES, MQ_ADD_CODES, RC_TABLE } = rc;
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('mq-rc code tables are contiguous and ordered', () => {
  it('MQ_ADD_CODES is 64..73 with no gap, listed in ascending order', () => {
    expect(MQ_ADD_CODES.map((c) => c.code)).toEqual(range(64, 73));
  });
  it('MQ_ADD_CODES names are unique, MQ_ADD_ prefixed, and each equals its exported constant', () => {
    const exported = rc as unknown as Record<string, unknown>;
    expect(new Set(MQ_ADD_CODES.map((c) => c.name)).size).toBe(MQ_ADD_CODES.length);
    for (const c of MQ_ADD_CODES) {
      expect(c.name.startsWith('MQ_ADD_'), c.name).toBe(true);
      expect(exported[c.name], c.name).toBe(c.code);
    }
  });
  it('RC_TABLE is 0 then 2..19 (1 is deliberately unused), ascending', () => {
    expect(RC_TABLE.map((e) => e.code)).toEqual([0, ...range(2, 19)]);
    const exported = rc as unknown as Record<string, unknown>;
    for (const e of RC_TABLE) expect(exported[e.name], e.name).toBe(e.code);
  });
  it('GATE_CODES is 75..77 contiguous with unique names, one past the mq-add block with only 74 spare', () => {
    expect(GATE_CODES.map((c) => c.code)).toEqual(range(75, 77));
    expect(new Set(GATE_CODES.map((c) => c.name)).size).toBe(GATE_CODES.length);
    expect(Math.max(...MQ_ADD_CODES.map((c) => c.code)) + 2).toBe(Math.min(...GATE_CODES.map((c) => c.code)));
  });
  it('no name is shared across the three tables, and the three code ranges are disjoint', () => {
    const all = [...RC_TABLE, ...MQ_ADD_CODES, ...GATE_CODES];
    expect(new Set(all.map((e) => e.name)).size).toBe(all.length);
    expect(new Set(all.map((e) => e.code)).size).toBe(all.length);
  });
});
