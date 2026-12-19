import { describe, expect, it } from 'vitest';
import { Cmd } from '../sim/commands';
import type { FighterView, ObservationView } from './agent';
import { RandomBot } from './random-bot';

const fv = (x: number): FighterView => ({ id: 0, x, y: 0, w: 80, h: 80, hp: 100, maxHp: 100, flags: 0, alive: true });
const view = (seed: number, side: 0 | 1 = 0): ObservationView => ({ side, tick: 0, self: fv(0), opponent: fv(500), cooldowns: [0, 0, 0, 0], matchSeed: seed });
const run = (bot: RandomBot, n: number, v = view(7)): number[] => Array.from({ length: n }, () => bot.observe(v));

describe('RandomBot audit', () => {
  it('seed 7 issues a pinned command sequence', () => {
    const out = run(new RandomBot(), 120);
    expect(out).toEqual(PINNED_SEQ);
  });

  it('resamples about 1 tick in 10 and uses every move, primary and secondary', () => {
    const out = run(new RandomBot(), 6000, view(3));
    const changes = out.filter((c, i) => i > 0 && c !== out[i - 1]).length;
    expect(changes).toBe(PINNED_CHANGES);
    const moves = new Set(out.map((c) => c & (Cmd.up | Cmd.down | Cmd.left | Cmd.right)));
    expect(moves.size).toBe(9);
    expect(out.filter((c) => (c & Cmd.primary) !== 0).length).toBe(PINNED_PRI);
    expect(out.filter((c) => (c & Cmd.secondary) !== 0).length).toBe(PINNED_SEC);
  });

  it('side 1 draws from a different stream than side 0 and save/load resumes exactly', () => {
    expect(run(new RandomBot(), 60, view(7, 1))).not.toEqual(run(new RandomBot(), 60, view(7, 0)));
    const a = new RandomBot('x');
    run(a, 37);
    const saved = JSON.parse(JSON.stringify(a.save())) as ReturnType<RandomBot['save']>;
    const b = new RandomBot('x');
    b.load(saved);
    expect(run(b, 200)).toEqual(run(a, 200));
    expect(new RandomBot().id).toBe('random');
  });

  it('load rejects a non-record state naming the bot id and a missing held field', () => {
    expect(() => { new RandomBot('zed').load(null); }).toThrow('zed: agent state is not a record');
    expect(() => { new RandomBot().load({ rng: null }); }).toThrow('held');
  });
});

const PINNED_SEQ = [0,0,0,0,0,0,0,0,0,17,17,17,17,40,40,40,40,40,40,40,40,40,40,40,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,48,1,1,1,1,1,1,1,1,1,1,1,18,18,18,18,18,18,18,18,18,18,18,18,18,10,10,10,10,10,10,10,10,24,24,24,24,24,24,4,4,4,48,48,42,42,42,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5];
const PINNED_CHANGES = 581;
const PINNED_PRI = 2913;
const PINNED_SEC = 1567;
