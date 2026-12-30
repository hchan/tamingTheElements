// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import { matchStart, type TestWs } from '../../testing/net/fake-online-service';
import { CHAT_CAP_BIT } from '../net/ws/chat-rules';
import { REMATCH_CAP_BIT } from '../net/ws/rematch-protocol';
import { click, play, q, rig, run, say, type Rig } from './online-quick-kit';
import { OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    h$.created.push({ launch });
    return { destroy: () => { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

async function ended(caps: number): Promise<{ r: Rig; a: HTMLElement; ws: TestWs }> {
  const r = rig();
  r.h.svc.caps = caps;
  const [a] = await play(r);
  h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 100);
  return { r, a, ws: r.h.svc.sockets[0] as TestWs };
}

const box = (a: HTMLElement): HTMLInputElement => q(a, 'chatInput') as HTMLInputElement;
const type = (a: HTMLElement, text: string): void => {
  box(a).value = text;
  box(a).dispatchEvent(new Event('input', { bubbles: true }));
};

describe('chat after a match', () => {
  it('a line typed to the last opponent is not left in the box for a new one', async () => {
    const { r, a, ws } = await ended(CHAT_CAP_BIT);
    type(a, 'you only won by luck');
    click(a, 'quickAgain');
    await run(r, 100);
    ws.serve(matchStart(0, 9, { simVersion: SIM_VERSION }));
    await run(r, 100);
    expect(box(a).value).toBe('');
    expect((q(a, 'chatSend') as HTMLButtonElement).disabled).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a rematch with the same opponent keeps the half typed line', async () => {
    const { r, a, ws } = await ended(CHAT_CAP_BIT | REMATCH_CAP_BIT);
    type(a, 'good game');
    click(a, 'quickAgain');
    ws.serve(Uint8Array.of(0x29, 0));
    await run(r, 100);
    ws.serve(matchStart(0, 9, { simVersion: SIM_VERSION }));
    await run(r, 100);
    expect(box(a).value).toBe('good game');
    r.unmounts.forEach((u) => { u(); });
  });

  it('closes the message box once the result card says the opponent left', async () => {
    const { r, a, ws } = await ended(CHAT_CAP_BIT | REMATCH_CAP_BIT);
    expect(box(a).disabled).toBe(false);
    ws.serve(Uint8Array.of(0x29, 2));
    await run(r, 100);
    expect(say(a)).toBe(OPPONENT_LEFT_TEXT);
    expect(box(a).disabled).toBe(true);
    expect(q(a, 'chatNote').textContent).toBe('Opponent is away');
    r.unmounts.forEach((u) => { u(); });
  });

  it('stops saying it is reconnecting once the connection is given up', async () => {
    const { r, a, ws } = await ended(CHAT_CAP_BIT);
    r.h.svc.refuseSockets = 99;
    ws.drop(1006);
    await run(r, 100);
    expect(q(a, 'chatNote').textContent).toBe('Reconnecting...');
    await run(r, 120_000);
    expect(q(a, 'chatNote').textContent).toBe('Connection lost. Chat is closed.');
    expect(box(a).disabled).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('closes the message box when the service closes the connection', async () => {
    const { r, a, ws } = await ended(CHAT_CAP_BIT);
    ws.drop(1000);
    await run(r, 100);
    expect(q(a, 'chatNote').textContent).toBe('Connection lost. Chat is closed.');
    expect(box(a).disabled).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });
});
