import { describe, expect, it } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { NaiveBot } from '../../tools/sim/naive-bot';

const f = (x: number, y: number) => ({ x, y }) as never;

describe('NaiveBot (tools/sim/naive-bot.ts)', () => {
  it('walks toward the foe and always holds primary, never secondary', () => {
    const b = new NaiveBot();
    expect(b.observe({ self: f(0, 0), opponent: f(100, 50) } as never)).toBe(Cmd.primary | Cmd.right | Cmd.down);
    expect(b.observe({ self: f(100, 50), opponent: f(0, 0) } as never)).toBe(Cmd.primary | Cmd.left | Cmd.up);
    expect(b.observe({ self: f(0, 0), opponent: f(3, 3) } as never)).toBe(Cmd.primary);
    expect(b.save()).toBeNull();
  });
});
