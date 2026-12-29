// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { TestWs } from '../../testing/net/fake-online-service';
import { click, q, rig, run, type Rig } from './online-quick-kit';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_CANCEL_ID, LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';
import { CONNECTING_TEXT } from './online-quick-model';

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const listed = Uint8Array.of(0x25, 1, ...enc('QWE234'), 3, 2, 0, 5, 4, ...enc('Ashe'));
const created = Uint8Array.of(0x21, ...enc('ASD234'), 2, 88);

afterEach(() => { document.body.replaceChildren(); });

async function open(): Promise<{ r: Rig; n: HTMLElement; ws: TestWs }> {
  const r = rig(undefined, { name: () => 'Wren' });
  r.h.svc.caps = 2;
  r.h.svc.resumeSessions = false; // only a match is resumed
  const n = r.mount();
  click(n, LOBBY_SHOW_ID);
  await run(r, 500);
  const ws = r.h.svc.sockets[0] as TestWs;
  ws.serve(listed);
  await run(r, 50);
  return { r, n, ws };
}

/** The link drops and stays down for a while. */
async function cut(r: Rig, ws: TestWs): Promise<void> {
  r.h.svc.refuseSockets = 1000;
  ws.drop(1006);
  await run(r, 1500);
}

const note = (n: HTMLElement): string => q(n, 'lobbyNote').textContent;
const joins = (n: HTMLElement): number => n.querySelectorAll(`#${LOBBY_LIST_ID} button`).length;
const opens = (ws: TestWs): number => ws.sent.filter((m) => m[0] === 0x26).length;
const lastSocket = (r: Rig): TestWs => r.h.svc.sockets.at(-1) as TestWs;

describe('open games list while the link is down', () => {
  it('offers no game to join or host, and says it is connecting, until the link is back', async () => {
    const { r, n, ws } = await open();
    q(n, LOBBY_LIST_ID).querySelector('button')?.focus();
    await cut(r, ws);
    expect(note(n)).toBe(CONNECTING_TEXT);
    expect(joins(n)).toBe(0);
    expect(q(n, LOBBY_HOST_ID).hidden).toBe(true);
    expect(n.querySelector('#openGames')?.contains(document.activeElement)).toBe(true);
    r.h.svc.refuseSockets = 0;
    await run(r, 20_000);
    lastSocket(r).serve(listed);
    await run(r, 50);
    expect(note(n)).toBe('');
    expect(joins(n)).toBe(1);
    expect(q(n, LOBBY_HOST_ID).hidden).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('does not say my game is open, keeps Cancel, and lists it again once back', async () => {
    const { r, n, ws } = await open();
    click(n, LOBBY_HOST_ID);
    ws.serve(created);
    await run(r, 50);
    await cut(r, ws);
    expect(q(n, 'lobbyMine').hidden).toBe(true);
    expect(q(n, LOBBY_CANCEL_ID).hidden).toBe(false);
    r.h.svc.refuseSockets = 0;
    await run(r, 20_000);
    expect(opens(lastSocket(r))).toBe(1);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a game cancelled while the link is down stays cancelled', async () => {
    const { r, n, ws } = await open();
    click(n, LOBBY_HOST_ID);
    ws.serve(created);
    await run(r, 50);
    await cut(r, ws);
    click(n, LOBBY_CANCEL_ID);
    r.h.svc.refuseSockets = 0;
    await run(r, 20_000);
    expect(opens(lastSocket(r))).toBe(0);
    r.unmounts.forEach((u) => { u(); });
  });
});
