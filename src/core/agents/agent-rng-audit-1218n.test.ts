import { describe, expect, it } from 'vitest';
import { AgentRng } from './agent-rng';
import { RandomBot } from './random-bot';
import type { AgentState, ObservationView } from './agent';

const v = (matchSeed: number, side: 0 | 1) => ({ matchSeed, side });
const draw = (r: AgentRng, view: { matchSeed: number; side: 0 | 1 }, n: number) => Array.from({ length: n }, () => r.int(view, 1000));

describe('agent-rng audit 1218n', () => {
  it('draws are seed and side specific, rebinding restarts the stream', () => {
    const a = new AgentRng();
    const s0 = draw(a, v(5, 0), 6);
    expect(draw(new AgentRng(), v(5, 0), 6)).toEqual(s0);
    expect(draw(new AgentRng(), v(5, 1), 6)).not.toEqual(s0);
    expect(draw(new AgentRng(), v(6, 0), 6)).not.toEqual(s0);
    expect(draw(a, v(5, 1), 6)).toEqual(draw(new AgentRng(), v(5, 1), 6));
    expect(draw(a, v(5, 0), 6)).toEqual(s0);
    expect(draw(a, v(5, 0), 6)).not.toEqual(s0);
    const b = new AgentRng();
    draw(b, v(5, 0), 2);
    expect(draw(b, v(7, 0), 3)).toEqual(draw(new AgentRng(), v(7, 0), 3));
  });
  it('save and load round trip, null and bad input', () => {
    const a = new AgentRng();
    expect(a.save()).toBeNull();
    draw(a, v(9, 1), 3);
    const st = a.save();
    expect(st?.seed).toBe(9);
    expect(st?.side).toBe(1);
    expect(st?.words).toHaveLength(4);
    const b = new AgentRng();
    b.load(JSON.parse(JSON.stringify(st)) as AgentState);
    expect(b.save()).toEqual(st);
    expect(draw(b, v(9, 1), 5)).toEqual(draw(a, v(9, 1), 5));
    const c = new AgentRng();
    c.load({ seed: 9, side: 0, words: st?.words ?? [] });
    expect(c.save()?.side).toBe(0);
    b.load(null);
    expect(b.save()).toBeNull();
    expect(() => {
      c.load({ seed: 1, side: 0, words: [1, 'x'] });
    }).toThrow('AgentRng: bad words');
    expect(() => {
      c.load({ seed: 1, side: 0 });
    }).toThrow('AgentRng: bad words');
  });
  it('RandomBot is sticky, replays and restores', () => {
    const view = { matchSeed: 3, side: 0 } as unknown as ObservationView;
    const bot = new RandomBot('rb');
    const run = (b: RandomBot, n: number) => Array.from({ length: n }, () => b.observe(view));
    const seq = run(bot, 200);
    expect(run(new RandomBot(), 200)).toEqual(seq);
    const changes = seq.filter((c, i) => i > 0 && c !== seq[i - 1]).length;
    expect(changes).toBeGreaterThan(3);
    expect(changes).toBeLessThan(60);
    expect(new Set(seq).size).toBeGreaterThan(6);
    expect(bot.id).toBe('rb');
    expect(new RandomBot().id).toBe('random');
    const st = JSON.parse(JSON.stringify(bot.save())) as AgentState;
    const next = run(bot, 50);
    const r = new RandomBot('rb');
    r.load(st);
    expect(run(r, 50)).toEqual(next);
    expect(r.save()).toEqual(bot.save());
  });
  it('RandomBot resample rate and bit frequencies', () => {
    const view = { matchSeed: 3, side: 0 } as unknown as ObservationView;
    const b = new RandomBot();
    let ch = 0, p = 0, s = 0, prev = -1;
    for (let i = 0; i < 20000; i++) {
      const c = b.observe(view);
      if (c !== prev) ch++;
      prev = c;
      if ((c & 16) !== 0) p++;
      if ((c & 32) !== 0) s++;
    }
    expect(ch).toBeGreaterThan(1600);
    expect(ch).toBeLessThan(2300);
    expect(p).toBeGreaterThan(9000);
    expect(p).toBeLessThan(11000);
    expect(s).toBeGreaterThan(4300);
    expect(s).toBeLessThan(5700);
  });
});
