import { describe, expect, it } from 'vitest';
import golden from '@fixtures/replays/random-vs-random.replay.json';
import { parseReplay, rleEncode, type ReplayFile } from '@core/index';
import { ReplayCursor } from './cursor';

const file = parseReplay(JSON.stringify(golden));
const run = (c: ReplayCursor): void => {
  while (c.next()) {
    /* run */
  }
};

describe('ReplayCursor edges', () => {
  it('starts playing at tick 0 with the recorded total and no divergence', () => {
    const c = new ReplayCursor(file);
    expect(c.state).toBe('playing');
    expect(c.tick).toBe(0);
    expect(c.total).toBe(file.header.tickCount);
    expect(c.divergence).toBeUndefined();
  });

  it('rejects inputs whose length differs from tickCount', () => {
    const bad: ReplayFile = { ...file, inputs: [rleEncode([0, 0, 0]), file.inputs[1]] } as ReplayFile;
    expect(() => new ReplayCursor(bad)).toThrow(/tickCount/);
  });

  it('reports a wrong final hash as a divergence at tickCount', () => {
    const c = new ReplayCursor({ ...file, finalHash: file.finalHash ^ 1 });
    run(c);
    expect(c.state).toBe('diverged');
    expect(c.divergence).toMatchObject({ tick: file.header.tickCount, expected: file.finalHash ^ 1 });
  });

  it('returns undefined from next() once finished and does not advance', () => {
    const c = new ReplayCursor(file);
    run(c);
    expect(c.state).toBe('ok');
    expect(c.next()).toBeUndefined();
    expect(c.tick).toBe(file.header.tickCount);
  });
});
