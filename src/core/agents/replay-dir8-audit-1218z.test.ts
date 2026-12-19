import { describe, expect, it } from 'vitest';
import { ReplayAgent } from './replay-agent';
import type { ObservationView } from './agent';
import { NO_COMMAND } from '../sim/commands';
import { DIR8_X, DIR8_Y, dir8FromSigns } from '../math/dir8';

const view = {} as ObservationView;

describe('replay-agent audit', () => {
  it('returns the command at the tick, NO_COMMAND past the end, and a default id', () => {
    const a = new ReplayAgent([5, 0, 9]);
    expect([0, 1, 2, 3, 99].map((t) => a.observe(view, t))).toEqual([5, 0, 9, NO_COMMAND, NO_COMMAND]);
    expect(a.id).toBe('replay');
    expect(new ReplayAgent([], 'x').id).toBe('x');
  });
  it('save is null and load keeps the recording', () => {
    const a = new ReplayAgent([7]);
    expect(a.save()).toBeNull();
    a.load();
    expect(a.observe(view, 0)).toBe(7);
  });
});

describe('dir8 audit', () => {
  it('table is east then counter-clockwise, and signs round-trip every index', () => {
    expect([DIR8_X.join(), DIR8_Y.join()]).toEqual(['1,1,0,-1,-1,-1,0,1', '0,-1,-1,-1,0,1,1,1']);
    for (let i = 0; i < 8; i++) expect(dir8FromSigns(DIR8_X[i] ?? 0, DIR8_Y[i] ?? 0)).toBe(i);
  });
  it('uses the sign of large and fractional inputs; zero is -1', () => {
    expect(dir8FromSigns(250, -0.2)).toBe(1);
    expect(dir8FromSigns(-3, 0)).toBe(4);
    expect(dir8FromSigns(0, 7)).toBe(6);
    expect(dir8FromSigns(0, 0)).toBe(-1);
  });
});
