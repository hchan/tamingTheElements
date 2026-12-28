import { describe, expect, it, vi } from 'vitest';
import { teardown } from '../platform/test-hook';
import { destroyGame, type GameHandle } from './game-handle';

const fakeNode = () => {
  const remove = vi.fn();
  return { remove, node: { remove, querySelectorAll: () => [] } as unknown as HTMLElement };
};

const fakeGame = () => {
  let fire: () => void = () => undefined;
  const destroy = vi.fn();
  const once = vi.fn((_e: string, fn: () => void) => {
    fire = fn;
  });
  const game: GameHandle = { destroy, events: { once } };
  return { game, destroy, once, fire: () => { fire(); } };
};

describe('destroyGame', () => {
  it('removes the node at once when there is no game', () => {
    const { remove, node } = fakeNode();
    destroyGame(undefined, node);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('tolerates neither game nor node', () => {
    const settledBefore = teardown.settled;
    destroyGame(undefined, undefined);
    expect(teardown.settled).toBe(settledBefore);
  });

  it('destroys with canvas removal and keeps the node until the destroy event', () => {
    const { remove, node } = fakeNode();
    const g = fakeGame();
    destroyGame(g.game, node);
    expect(g.once).toHaveBeenCalledWith('destroy', expect.any(Function));
    expect(g.destroy).toHaveBeenCalledWith(true);
    expect(remove).not.toHaveBeenCalled();
    g.fire();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('chains teardown.settled until the destroy event fires', async () => {
    const { node } = fakeNode();
    const g = fakeGame();
    const before = teardown.settled;
    destroyGame(g.game, node);
    expect(teardown.settled).not.toBe(before);
    let done = false;
    void teardown.settled.then(() => {
      done = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBe(false);
    g.fire();
    await teardown.settled;
    expect(done).toBe(true);
  });
});
