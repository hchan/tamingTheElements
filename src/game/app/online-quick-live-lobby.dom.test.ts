// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { matchStart, type TestWs } from '../../testing/net/fake-online-service';
import { click, frames, q, rig, run, say, shown, WALL } from './online-quick-kit';
import { pingBucket, pingHintFromRtt } from './lobby-ping';
import { heroElementByte, LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';
import { REST_KEY, resetRestMemory } from './online-quick-model';

const OPEN = 0x26;
const rows = (name: string): Uint8Array => {
  const n = new TextEncoder().encode(name);
  return Uint8Array.of(0x25, 1, ...new TextEncoder().encode('QWE234'), 3, 2, 0, 5, n.length, ...n);
};

afterEach(() => { document.body.replaceChildren(); resetRestMemory(); });

describe('live open games list on the Online screen', () => {
  it('lists games from the real client socket, hosts with the saved name and starts the pick on a match', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 1500);
    expect(r.clients).toHaveLength(1);
    const ws = r.h.svc.sockets[0] as TestWs;
    expect(frames(ws, 0x24)).toBe(1); // LOBBY_LIST polled once WELCOME was replayed
    ws.serve(rows('Ashe'));
    await run(r, 50);
    expect(q(n, LOBBY_LIST_ID).textContent).toContain('Ashe');
    click(n, LOBBY_HOST_ID);
    const open = ws.sent.find((b) => b[0] === OPEN);
    expect(open && new TextDecoder().decode(open.slice(6))).toBe('Wren');
    ws.serve(matchStart(0, 7, r.h.svc));
    await run(r, 100);
    expect(shown(n, 'quickReady')).toBe(true);
    expect(n.querySelector(`#${LOBBY_LIST_ID}`)).toBeNull();
    expect(r.clients).toHaveLength(1);
    expect(frames(ws, 0x27)).toBe(0); // no ROOM_LEAVE into a running match
    r.unmounts.forEach((u) => { u(); });
  });

  it('opens no socket until the player asks for open games', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    const n = r.mount();
    await run(r, 1500);
    expect(r.clients).toHaveLength(0);
    expect(r.h.svc.sockets).toHaveLength(0);
    expect(n.querySelector(`#${LOBBY_LIST_ID}`)).toBeNull();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    expect(r.clients).toHaveLength(1);
    expect(n.querySelector('#lobbyShow')).toBeNull();
    r.unmounts.forEach((u) => { u(); });
  });

  it('Find an opponent closes the list socket and queues on a fresh one', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    click(n, 'quickFind');
    await run(r, 200);
    expect(n.querySelector(`#${LOBBY_LIST_ID}`)).toBeNull();
    expect(r.clients).toHaveLength(2);
    expect(frames(r.h.svc.sockets[1] as TestWs, 0x10)).toBe(1);
    r.unmounts.forEach((u) => { u(); });
  });

  const created = Uint8Array.of(0x21, ...new TextEncoder().encode('QWE234'), 2, 88);

  it.each([
    ['my open game', [created]],
    ['my open game while someone is joining it', [created, Uint8Array.of(0x23, 1)]],
    ['my game that is still opening', []],
  ])('says so when Find an opponent closes %s', async (_name, served) => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    const ws = r.h.svc.sockets[0] as TestWs;
    click(n, LOBBY_HOST_ID);
    for (const f of served) ws.serve(f);
    await run(r, 50);
    click(n, 'quickFind');
    expect(frames(ws, 0x27)).toBe(1); // ROOM_LEAVE: the open game really is closed
    expect(say(n)).toBe('Your open game was closed. Connecting...');
    await run(r, 200);
    expect(say(n)).toMatch(/^Your open game was closed\. Looking for an opponent\.\.\./);
    // The next search closes nothing, so it says nothing about a game.
    click(n, 'quickCancel');
    click(n, 'quickFind');
    await run(r, 200);
    expect(say(n)).toMatch(/^Looking for an opponent/);
    r.unmounts.forEach((u) => { u(); });
  });

  it('says nothing about a game when there was none to close', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    const ws = r.h.svc.sockets[0] as TestWs;
    click(n, LOBBY_HOST_ID);
    ws.serve(created);
    await run(r, 50);
    click(n, 'lobbyCancel'); // the player closed it
    click(n, 'quickFind');
    expect(say(n)).toBe('Connecting...');
    await run(r, 200);
    expect(say(n)).toMatch(/^Looking for an opponent/);
    r.unmounts.forEach((u) => { u(); });
  });

  it('says so when a search refused by the resting wait closes my open game, through the countdown', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    const ws = r.h.svc.sockets[0] as TestWs;
    click(n, LOBBY_HOST_ID);
    ws.serve(created);
    await run(r, 50);
    r.storage.setItem(REST_KEY, String(WALL + r.h.clock.ms + 300_000)); // another tab was told the service is resting
    click(n, 'quickFind');
    expect(frames(ws, 0x27)).toBe(1);
    expect(say(n)).toBe('Your open game was closed. The game is resting. Please look again in about 5 min.');
    await run(r, 90_000);
    expect(say(n)).toBe('Your open game was closed. The game is resting. Please look again in about 4 min.');
    r.unmounts.forEach((u) => { u(); });
  });

  it('offers no hosting or joining while a search is running', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    (r.h.svc.sockets[0] as TestWs).serve(rows('Ashe'));
    await run(r, 50);
    expect(n.querySelector(`#${LOBBY_LIST_ID} button`)).not.toBeNull();
    click(n, 'quickFind');
    const offers = (): Element | null => n.querySelector(`#${LOBBY_SHOW_ID}, #${LOBBY_HOST_ID}, #${LOBBY_LIST_ID}`);
    expect(offers()).toBeNull();
    await run(r, 200);
    expect(offers()).toBeNull();
    r.unmounts.forEach((u) => { u(); });
  });

  it('pins the ping hint unit and the hero element byte', () => {
    expect(pingHintFromRtt(undefined)).toBe(0);
    expect(pingHintFromRtt(41)).toBe(5);
    expect(pingHintFromRtt(99999)).toBe(255);
    expect([pingBucket(0), pingBucket(6), pingBucket(7), pingBucket(15), pingBucket(16)]).toEqual(['', 'Near', 'Fair', 'Fair', 'Far']);
    expect(heroElementByte('nobody' as never)).toBe(4);
  });

  it('shows the chat dock only once a friend joined my game, and keeps it through the pick', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 3;
    const n = r.mount();
    const dock = (): boolean => !q(n, 'chatDock').hidden;
    click(n, LOBBY_SHOW_ID);
    await run(r, 1500);
    expect(dock()).toBe(false); // browsing
    const ws = r.h.svc.sockets[0] as TestWs;
    click(n, LOBBY_HOST_ID);
    ws.serve(Uint8Array.of(0x21, ...new TextEncoder().encode('QWE234'), 2, 88));
    await run(r, 50);
    expect(dock()).toBe(false); // waiting alone in my own game
    ws.serve(Uint8Array.of(0x23, 0));
    await run(r, 50);
    expect(dock()).toBe(true);
    ws.serve(matchStart(0, 7, r.h.svc));
    await run(r, 100);
    expect(shown(n, 'quickReady')).toBe(true);
    expect(dock()).toBe(true); // follows the pick
    r.unmounts.forEach((u) => { u(); });
  });
});
