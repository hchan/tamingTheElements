import { describe, expect, it } from 'vitest';
import { Cmd, type Command } from '@core/index';
import { createAimedPresses, createPressQueue } from './press-queue';

const MOVES = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

/** What the sim counts: the ticks on which `bit` is up after being down. */
function presses(commands: readonly Command[], bit: Command): number {
  return commands.filter((c, i) => (c & bit) !== 0 && ((commands[i - 1] ?? 0) & bit) === 0).length;
}

describe('createPressQueue', () => {
  it('keeps a press released before its tick, for one tick only', () => {
    const q = createPressQueue();
    q.add(Cmd.primary);
    expect([q.take(0), q.take(0)]).toEqual([Cmd.primary, 0]);
  });

  it('shows a release between two presses that fell in one tick, and keeps no third', () => {
    const q = createPressQueue();
    q.add(Cmd.primary);
    q.add(Cmd.primary);
    q.add(Cmd.primary);
    const sent = Array.from({ length: 8 }, () => q.take(0));
    expect(presses(sent, Cmd.primary)).toBe(2);
    expect(sent.slice(3)).toEqual([0, 0, 0, 0, 0]);
  });

  it('lets a held key go for a tick when it was pressed again, then holds it', () => {
    const q = createPressQueue();
    q.add(Cmd.primary);
    const first = q.take(Cmd.primary);
    q.add(Cmd.primary);
    const sent = [first, q.take(Cmd.primary), q.take(Cmd.primary), q.take(Cmd.primary)];
    expect(sent).toEqual([Cmd.primary, 0, Cmd.primary, Cmd.primary]);
  });

  it('keeps keys pressed together on one tick when one of them has to show its release first', () => {
    const q = createPressQueue();
    q.take(Cmd.primary);
    q.add(Cmd.primary | Cmd.secondary);
    expect(q.take(0)).toBe(0);
    expect(q.take(0)).toBe(Cmd.primary | Cmd.secondary);
  });

  it('forgets only the dropped bits, a doubled press included', () => {
    const q = createPressQueue();
    q.add(Cmd.primary | Cmd.secondary);
    q.add(Cmd.primary);
    q.drop(Cmd.primary);
    expect([q.take(0), q.take(0), q.take(0)]).toEqual([Cmd.secondary, 0, 0]);
  });
});

describe('createAimedPresses', () => {
  /** Offers `held` and accepts it. */
  const send = (q: ReturnType<typeof createAimedPresses>, held: Command): Command => {
    const command = q.next(held);
    q.sent();
    return command;
  };

  it('offers a refused press again after the key is up, until it is taken', () => {
    const q = createAimedPresses(MOVES);
    expect(q.next(Cmd.primary)).toBe(Cmd.primary);
    expect(q.next(0)).toBe(Cmd.primary);
    expect(send(q, 0)).toBe(Cmd.primary);
    expect(send(q, 0)).toBe(0);
  });

  it('aims a late press the way the stick was at the press, not at the send', () => {
    const q = createAimedPresses(MOVES);
    q.next(Cmd.left | Cmd.primary);
    expect(send(q, Cmd.right)).toBe(Cmd.left | Cmd.primary);
    expect(send(q, Cmd.right)).toBe(Cmd.right);
  });

  it('sends two taps as two presses with their own aims', () => {
    const q = createAimedPresses(MOVES);
    q.next(Cmd.left | Cmd.primary);
    q.next(0);
    q.next(Cmd.up | Cmd.primary);
    const sent = [send(q, 0), send(q, 0), send(q, 0), send(q, 0)];
    expect(sent).toEqual([Cmd.left | Cmd.primary, 0, Cmd.up | Cmd.primary, 0]);
  });

  it('holds back a later button that is still down so the earlier aim does not take it', () => {
    const q = createAimedPresses(MOVES);
    q.next(Cmd.left | Cmd.primary);
    q.next(Cmd.right | Cmd.secondary);
    expect(send(q, Cmd.right | Cmd.secondary)).toBe(Cmd.left | Cmd.primary);
    expect(send(q, Cmd.right | Cmd.secondary)).toBe(Cmd.right | Cmd.secondary);
  });

  it('keeps a button held after its press without pressing it again', () => {
    const q = createAimedPresses(MOVES);
    const sent = [send(q, Cmd.primary), send(q, Cmd.primary), send(q, Cmd.primary)];
    expect(presses(sent, Cmd.primary)).toBe(1);
    expect(sent[2]).toBe(Cmd.primary);
  });

  it('does not count a direction as a press', () => {
    const q = createAimedPresses(MOVES);
    q.next(Cmd.left);
    expect(send(q, 0)).toBe(0);
  });
});
