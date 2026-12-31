// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardGame, type GuardedGame } from './game-guard';

/** Ends each booted game, which takes its notice and window listeners with it. */
const ends: (() => void)[] = [];

/** The graphics go in the moment between the renderer and 'ready': Phaser has noted it, the guard was not listening yet. */
function boot(contextLost: boolean) {
  const listeners = new Map<string, () => void>();
  const frame = vi.fn();
  const game: GuardedGame = {
    step: frame,
    canvas: document.createElement('canvas'),
    renderer: { contextLost },
    events: { once: (e, fn) => listeners.set(e, fn), emit: (e) => listeners.get(e)?.() },
    loop: { stop: () => undefined },
    destroy: () => undefined,
  };
  const host = document.createElement('div');
  document.body.append(host);
  guardGame(game, host, { online: false, loading: false });
  game.events.emit('ready');
  ends.push(() => { game.events.emit('destroy'); });
  return { game, frame, notice: () => host.querySelector('[role="alert"]') };
}

afterEach(() => {
  ends.splice(0).forEach((end) => { end(); });
  document.body.replaceChildren();
});

describe('a graphics context lost before the game is ready', () => {
  it('says so with a way out, holds the fight, and clears once the picture is back', () => {
    const g = boot(true);
    expect(g.notice()?.textContent).toContain('The graphics stopped.');
    expect(g.notice()?.querySelector('a')).not.toBeNull();
    g.game.step(0, 20);
    expect(g.frame).not.toHaveBeenCalled();
    g.game.canvas?.dispatchEvent(new Event('webglcontextrestored'));
    expect(g.notice()).toBeNull();
    g.game.step(20, 20);
    expect(g.frame).toHaveBeenCalledTimes(1);
  });

  it('says nothing when the context is there', () => {
    expect(boot(false).notice()).toBeNull();
  });
});
