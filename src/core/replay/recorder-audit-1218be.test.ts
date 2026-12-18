import { describe, expect, it } from 'vitest';
import type { Command } from '../sim/commands';
import { hash } from '../sim/hash';
import { createMatch } from '../sim/match';
import { step } from '../sim/step';
import { HASH_INTERVAL, headerFromSetup } from './format';
import { playReplay } from './player';
import { GOLDEN_SETUP } from './record-bots';
import { ReplayRecorder } from './recorder';
import { rleDecode } from './rle';

/** Distinct per-side, per-tick commands so a swapped or shifted stream cannot match. */
const cmdsAt = (t: number): readonly [Command, Command] => [(t % 7) as Command, ((t * 3 + 1) % 5) as Command];

function run(ticks: number): { rec: ReplayRecorder; live: number[]; world: ReturnType<typeof createMatch> } {
  const world = createMatch(GOLDEN_SETUP);
  const rec = new ReplayRecorder(GOLDEN_SETUP);
  const live: number[] = [];
  for (let t = 0; t < ticks; t++) {
    if (t % HASH_INTERVAL === 0) live.push(hash(world.state));
    const c = cmdsAt(t);
    rec.record(world, c);
    step(world, c);
  }
  return { rec, live, world };
}

describe('ReplayRecorder audit', () => {
  it('records each side stream in order and sizes the header by tick count', () => {
    const { rec, world } = run(120);
    const f = rec.finish(world);
    expect(f.header.tickCount).toBe(120);
    expect(f.header).toEqual(headerFromSetup(GOLDEN_SETUP, 120));
    expect(rleDecode(f.inputs[0])).toEqual(Array.from({ length: 120 }, (_, t) => cmdsAt(t)[0]));
    expect(rleDecode(f.inputs[1])).toEqual(Array.from({ length: 120 }, (_, t) => cmdsAt(t)[1]));
  });

  it('checkpoints the state hash at ticks 0, 50, 100 (before the step) and the final hash after the last', () => {
    const { rec, live, world } = run(120);
    const f = rec.finish(world);
    expect(live).toHaveLength(3);
    expect(f.hashes).toEqual(live);
    expect(f.finalHash).toBe(hash(world.state));
    expect(f.finalHash).not.toBe(live[2]);
    // Exactly on a boundary the checkpoint for the end tick is not recorded: only the final hash covers it.
    const edge = run(HASH_INTERVAL);
    expect(edge.rec.finish(edge.world).hashes).toEqual([edge.live[0]]);
  });

  it('throws on a desynced record call and names both ticks; finish does not alias internal hashes', () => {
    const world = createMatch(GOLDEN_SETUP);
    const rec = new ReplayRecorder(GOLDEN_SETUP);
    rec.record(world, cmdsAt(0));
    expect(() => rec.record(world, cmdsAt(0))).toThrow('recorder out of sync: tick 0, recorded 1');
    step(world, cmdsAt(0));
    const skip = new ReplayRecorder(GOLDEN_SETUP);
    expect(() => skip.record(world, cmdsAt(1))).toThrow('recorder out of sync: tick 1, recorded 0');
    const a = rec.finish(world);
    (a.hashes as number[]).push(123);
    expect(rec.finish(world).hashes).toHaveLength(1);
  });

  it('a recorded replay verifies, and the cheats flag lands in the header only when asked', () => {
    const { rec, world } = run(75);
    const f = rec.finish(world);
    expect(playReplay(f).ok).toBe(true);
    expect('cheats' in f.header).toBe(false);
    expect(rec.finish(world, true).header.cheats).toBe(true);
    const swapped = { ...f, inputs: [f.inputs[1], f.inputs[0]] as typeof f.inputs };
    expect(playReplay(swapped).ok).toBe(false);
  });
});
