// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { OnlineClient, OnlineEvent } from '../net/ws/online-client';
import { showListButton, startQuickLobby } from './online-lobby-link';

describe('showListButton', () => {
  it('returns a wrapper with the lobbyShow button', () => {
    const wrap = showListButton(() => {});
    const btn = wrap.querySelector('button#lobbyShow') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.type).toBe('button');
    expect(btn.textContent).toBe('Show open games');
  });
  it('click calls onClick once', () => {
    const onClick = vi.fn();
    const btn = showListButton(onClick).querySelector('button') as HTMLButtonElement;
    btn.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('startQuickLobby socket close', () => {
  function rig() {
    const timers = new Map<number, () => void>();
    let id = 0;
    const after = (_ms: number, fn: () => void): (() => void) => { const k = ++id; timers.set(k, fn); return () => { timers.delete(k); }; };
    const c = {
      onEvent: undefined as ((e: OnlineEvent) => void) | undefined,
      connect: () => Promise.resolve({ ok: true }),
      close: vi.fn(), sendFrame: vi.fn(() => false), onFrame: () => () => {}, welcomeFrame: () => undefined, rttMs: () => 0,
    };
    const onFail = vi.fn();
    const q = startQuickLobby({
      client: () => c as unknown as OnlineClient, now: () => 0, after, name: () => 'p', element: () => 0, adopt: vi.fn(), onFail,
    });
    document.body.append(q.holder);
    return { c, q, timers, onFail };
  }
  const flush = async (): Promise<void> => { await Promise.resolve(); await Promise.resolve(); };

  it('says it is connecting until the list arrives (the ask button is already gone)', async () => {
    vi.useFakeTimers();
    const { q } = rig();
    const line = q.holder.querySelector('.onlineLobby [role="status"]');
    // Empty when the region arrives, filled afterwards: a screen reader reads only the change.
    expect(line?.textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(line?.textContent).toBe('Connecting...');
    vi.useRealTimers();
    await flush();
    // The line made way for the list itself, which keeps its own note.
    expect([...q.holder.children].map((e) => e.id)).toEqual(['lobby']);
    q.stop();
  });

  it('a closed event stops the list, detaches the holder and fails once', async () => {
    const { c, q, timers, onFail } = rig();
    await flush();
    expect(timers.size).toBe(1);
    c.onEvent?.({ t: 'closed', failure: { kind: 'network' } });
    expect(timers.size).toBe(0);
    expect(q.holder.isConnected).toBe(false);
    expect(onFail).toHaveBeenCalledTimes(1);
    c.onEvent?.({ t: 'closed', failure: { kind: 'network' } });
    q.stop();
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(timers.size).toBe(0);
  });
});
