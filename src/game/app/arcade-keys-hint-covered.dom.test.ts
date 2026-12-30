// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guardGame, type GuardedGame } from '../boot/game-guard';
import { FIGHT_OVER_EVENT, ROUND_OVER_EVENT } from '../platform/battle-window-events';
import { dropKeysHint, keysHint } from './arcade-keys-hint';

/** The real guard over a game that does nothing; returns what loses and restores the picture. */
function picture(): { lose: () => void; restore: () => void } {
  const host = document.createElement('div');
  const canvas = document.createElement('canvas');
  host.append(canvas);
  document.body.append(host);
  const ready: (() => void)[] = [];
  const game: GuardedGame = {
    step: () => undefined,
    canvas,
    events: { once: (event, fn) => { if (event === 'ready') ready.push(fn); }, emit: () => undefined },
    loop: { stop: () => undefined },
    destroy: () => undefined,
  };
  guardGame(game, host, { online: false, loading: false });
  for (const fn of ready) fn();
  return {
    lose: () => { canvas.dispatchEvent(new Event('webglcontextlost')); },
    restore: () => { canvas.dispatchEvent(new Event('webglcontextrestored')); },
  };
}

describe('the two-player keys line under "The graphics stopped."', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    dropKeysHint();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('does not fade unseen: its time starts again once the picture is back', () => {
    const g = picture();
    const p = keysHint(500);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    vi.advanceTimersByTime(300);
    g.lose();
    vi.advanceTimersByTime(5000);
    expect(p.style.opacity).toBe('');
    g.restore();
    vi.advanceTimersByTime(400);
    expect(p.style.opacity).toBe('');
    vi.advanceTimersByTime(400);
    expect(p.style.opacity).toBe('0');
  });

  it('shown by the fallback under the notice, waits for the picture', () => {
    const g = picture();
    const p = keysHint(500);
    g.lose();
    vi.advanceTimersByTime(40000);
    expect(p.style.opacity).toBe('');
    g.restore();
    vi.advanceTimersByTime(1000);
    expect(p.style.opacity).toBe('0');
  });

  it('dropped under the notice, leaves no timer behind', () => {
    const g = picture();
    const p = keysHint(500);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    g.lose();
    window.dispatchEvent(new Event(ROUND_OVER_EVENT));
    g.restore();
    vi.advanceTimersByTime(2000);
    expect(p.style.visibility).toBe('hidden');
    expect(vi.getTimerCount()).toBe(0);
  });
});
