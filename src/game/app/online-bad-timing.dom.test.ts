// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorFrame, peerStatus, type TestWs } from '../../testing/net/fake-online-service';
import { click, frames, play, rig, run, say, shown } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    let once: (() => void) | undefined;
    return {
      destroy() { queueMicrotask(() => once?.()); },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
  },
}));

beforeEach(() => { resetRestMemory(); });
afterEach(() => { document.body.replaceChildren(); });

describe('a resting notice in a fight the opponent then leaves', () => {
  it('sends no new search from Play again and shows the resting screen', async () => {
    const r = rig();
    const [a] = await play(r);
    const ws = r.h.svc.sockets[0] as TestWs;
    ws.serve(errorFrame(0x0b, 300));
    await r.h.flush();
    ws.serve(peerStatus(1, 2));
    await run(r, 1000); // lets the newly shown Play again accept a press
    const joins = frames(ws, 0x10);
    click(a, 'quickAgain');
    await r.h.flush();
    expect(frames(ws, 0x10)).toBe(joins);
    expect(shown(a, 'quickCancel')).toBe(false);
    expect(say(a)).toContain('resting');
    r.unmounts.forEach((u) => { u(); });
  });
});

describe('a service notice while the opponent is away', () => {
  it('keeps the away line up through the notice and after it', async () => {
    const r = rig();
    const [a] = await play(r);
    const ws = r.h.svc.sockets[0] as TestWs;
    ws.serve(peerStatus(1, 0));
    await r.h.flush();
    const away = say(a);
    expect(away).not.toBe('');
    ws.emit('message', { data: '{"message": "Too Many Requests"}' });
    await r.h.flush();
    expect(say(a)).toBe(away);
    await run(r, 7000);
    expect(say(a)).toBe(away);
    r.unmounts.forEach((u) => { u(); });
  });
});
