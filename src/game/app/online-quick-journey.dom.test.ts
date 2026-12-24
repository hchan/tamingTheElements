// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RelayCore, encodeText, type RelayEvent } from '../../core/relay';
import { InMemoryStore } from '../../core/relay/testing';
import type { ArenaLaunch } from '../scenes/launch';
import type { TestWs } from '../../testing/net/fake-online-service';
import { resetRestMemory } from './online-quick-model';
import { click, play, rig, run, say, shown, type Rig } from './online-quick-kit';

// The two-page browser journey of tests/e2e/online-result.spec.ts without a browser: two quick-match screens, the real OnlineClient and the real
// RelayCore over in-memory sockets, the arena replaced by a stub that the test ends (the lockstep sim itself is pinned in src/testing/net).

const h$ = vi.hoisted(() => ({
  created: [] as Array<{ host: HTMLElement; launch: ArenaLaunch; destroyed: boolean }>,
}));

vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h$.created.push(g);
    return g;
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

/** Like src/testing/net/relay-core-service.ts attachRelayCore, but with the relay's chat switch as an option. */
function relayRig(chat: boolean): Rig & { events: RelayEvent[] } {
  const r = rig();
  r.h.svc.relay = undefined;
  const events: RelayEvent[] = [];
  const core = new RelayCore(new InMemoryStore(() => r.h.clock.ms), {
    send: (id, text) => { (r.h.svc.sockets[Number(id.slice(1))] as TestWs).emit('message', { data: text }); },
    close: () => undefined,
  }, { chat, onEvent: (e) => { events.push(e); } });
  let lcg = 7;
  const ctx = { now: () => r.h.clock.ms, randomInt: (n: number) => { lcg = (Math.imul(lcg, 1103515245) + 12345) >>> 0; return lcg % n; } };
  r.h.svc.onFrame = (ws, b) => { void core.handle(`c${String(r.h.svc.sockets.indexOf(ws as TestWs))}`, encodeText(b), ctx); };
  return { ...r, events };
}

/** Both arenas of the current match report the same final hash and end with `winner` (a slot, -1 a draw); returns the index of the first arena of this match. */
async function finish(r: Rig, first: number, winner: number): Promise<void> {
  for (const i of [first, first + 1]) {
    h$.created[i]?.launch.net?.onStatus?.('running', { simTick: 120, forfeitReason: undefined, desync: undefined, checkpoints: () => [[50, 111]], hashAt: (t: number) => (t === 120 ? 999 : undefined) } as never);
    h$.created[i]?.launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
  }
  await run(r, 300);
}

const results = (events: RelayEvent[]): Array<Extract<RelayEvent, { kind: 'result' }>> => events.filter((e): e is Extract<RelayEvent, { kind: 'result' }> => e.kind === 'result');

/** The result lines of both screens describe the same outcome from the two sides (online-result.spec.ts `mirrored`). */
function mirrored(x: string, y: string): boolean {
  if (x.includes('draw')) return y.includes('draw');
  return x.includes('You won') ? y.includes('opponent won') : y.includes('You won');
}

describe('online result journey on the real RelayCore (online-result.spec.ts)', () => {
  it('both screens end the match with mirrored lines and the relay records one agreed result; chat stays off by default', async () => {
    const r = relayRig(false);
    const [a, b] = await play(r);
    expect(h$.created).toHaveLength(2);
    await finish(r, 0, 0);
    for (const n of [a, b]) {
      expect(shown(n, 'quickAgain')).toBe(true);
      expect(shown(n, 'quickFailure')).toBe(false);
      expect(shown(n, 'chatDock')).toBe(false);
    }
    expect(say(a)).toMatch(/match|draw/i);
    expect(mirrored(say(a), say(b)), `${say(a)} / ${say(b)}`).toBe(true);
    expect(results(r.events)).toHaveLength(1);
    expect(results(r.events).every((x) => x.agreed)).toBe(true);
    expect(r.events.some((e) => e.kind === 'desync')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a draw reads as a draw on both screens', async () => {
    const r = relayRig(false);
    const [a, b] = await play(r);
    await finish(r, 0, -1);
    expect(say(a)).toMatch(/draw/i);
    expect(say(b)).toMatch(/draw/i);
    r.unmounts.forEach((u) => { u(); });
  });

  it('Play again on both screens starts a second match on the same sockets and the relay records two agreed results', async () => {
    const r = relayRig(false);
    const [a, b] = await play(r);
    await finish(r, 0, 0);
    click(a, 'quickAgain');
    click(b, 'quickAgain');
    await run(r, 200);
    for (const n of [a, b]) click(n, 'quickReady');
    await run(r, 3000);
    expect(h$.created).toHaveLength(4);
    expect(r.events.filter((e) => e.kind === 'match-start')).toHaveLength(2);
    await finish(r, 2, 0);
    for (const n of [a, b]) expect(shown(n, 'quickAgain')).toBe(true);
    expect(results(r.events)).toHaveLength(2);
    expect(results(r.events).every((x) => x.agreed)).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });
});

describe('online chat on the real RelayCore (online-result.spec.ts chat case)', () => {
  const q = (n: HTMLElement, id: string): HTMLElement => n.querySelector<HTMLElement>(`#${id}`) as HTMLElement;
  const type = (n: HTMLElement, text: string): void => {
    const input = q(n, 'chatInput') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const open = (n: HTMLElement): void => {
    if (q(n, 'chatToggle').getAttribute('aria-expanded') !== 'true') q(n, 'chatToggle').click();
  };
  const lines = (n: HTMLElement, cls: string): string[] => [...n.querySelectorAll(`.chat-line.${cls}`)].map((l) => l.textContent);

  it('lines go both ways, collapse shows an unread badge, a burst shows the rate note and the relay events hold counts only', async () => {
    const r = relayRig(true);
    const [a, b] = await play(r);
    for (const n of [a, b]) {
      expect(shown(n, 'chatDock')).toBe(true);
      open(n);
    }
    type(a, 'hello from a');
    click(a, 'chatSend');
    await run(r, 200);
    expect(lines(b, 'chat-opponent').some((t) => t.includes('hello from a'))).toBe(true);
    expect(lines(a, 'chat-you').some((t) => t.includes('hello from a'))).toBe(true);
    type(b, 'hi from b');
    click(b, 'chatSend');
    await run(r, 200);
    expect(lines(a, 'chat-opponent').some((t) => t.includes('hi from b'))).toBe(true);

    q(b, 'chatToggle').click();
    expect(q(b, 'chatPanel').hidden).toBe(true);
    await run(r, 1500);
    type(a, 'unread one');
    click(a, 'chatSend');
    await run(r, 200);
    expect(q(b, 'chatUnread').textContent).toBe('1');
    expect(q(b, 'chatToggle').getAttribute('aria-label')).toBe('Chat, 1 unread');
    open(b);
    expect(q(b, 'chatUnread').textContent).toBe('');
    expect(lines(b, 'chat-opponent').some((t) => t.includes('unread one'))).toBe(true);
    expect(r.events.filter((e) => e.kind === 'chat' && e.outcome === 'rate')).toHaveLength(0);

    // A synchronous burst: the client bucket (3 per burst) refuses one with a "Wait" note.
    for (const t of ['q1', 'q2', 'q3', 'q4']) {
      type(a, t);
      click(a, 'chatSend');
    }
    expect(q(a, 'chatNote').textContent).toMatch(/Wait|too fast/);

    await run(r, 200);
    const dump = JSON.stringify(r.events);
    for (const t of ['hello from a', 'hi from b', 'unread one', 'q1']) expect(dump).not.toContain(t);
    expect(r.events.some((e) => e.kind === 'chat')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('the dock stays on the result screen and lines still cross both ways', async () => {
    const r = relayRig(true);
    const [a, b] = await play(r);
    await finish(r, 0, 0);
    for (const n of [a, b]) {
      expect(shown(n, 'quickAgain')).toBe(true);
      expect(shown(n, 'chatDock')).toBe(true);
      open(n);
    }
    await run(r, 2000); // the client bucket refills
    type(a, 'gg from a');
    click(a, 'chatSend');
    await run(r, 200);
    expect(lines(b, 'chat-opponent').some((t) => t.includes('gg from a'))).toBe(true);
    type(b, 'gg from b');
    click(b, 'chatSend');
    await run(r, 200);
    expect(lines(a, 'chat-opponent').some((t) => t.includes('gg from b'))).toBe(true);
    expect(JSON.stringify(r.events)).not.toContain('gg from');
    expect(results(r.events)).toHaveLength(1);
    r.unmounts.forEach((u) => { u(); });
  });
});

