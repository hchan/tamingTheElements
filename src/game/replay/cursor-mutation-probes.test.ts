import { describe, expect, it } from 'vitest';
import golden from '@fixtures/replays/random-vs-random.replay.json';
import { HASH_INTERVAL, parseReplay, rleEncode, type ReplayFile } from '@core/index';
import { ReplayCursor } from './cursor';

const file = parseReplay(JSON.stringify(golden));

describe('ReplayCursor mutation probes', () => {
  it('checks the checkpoint hash at tick HASH_INTERVAL and reports the first mismatch there', () => {
    const hashes = file.hashes.slice();
    hashes[1] = (hashes[1] ?? 0) ^ 1;
    const c = new ReplayCursor({ ...file, hashes });
    while (c.next()) {
      /* run */
    }
    expect(c.state).toBe('diverged');
    expect(c.divergence).toMatchObject({ tick: HASH_INTERVAL, expected: hashes[1] });
  });

  it('rejects player-1 inputs longer than tickCount', () => {
    const long = Array.from({ length: file.header.tickCount + 1 }, () => 0);
    const bad: ReplayFile = { ...file, inputs: [file.inputs[0], rleEncode(long)] };
    expect(() => new ReplayCursor(bad)).toThrow(/tickCount/);
  });
});
