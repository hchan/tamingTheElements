// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { matchStart, type TestWs } from '../../testing/net/fake-online-service';
import { decodeRoomOpen } from '../net/ws/lobby-protocol';
import { click, frames, memoryStorage, q, rig, run, type Rig } from './online-quick-kit';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_HOST_ID } from './online-lobby-view';

/** "Your name" edited while my game is listed (lobby-rename-while-hosting-1229). */

const OPEN = 0x26;
const LEAVE = 0x27;
const CREATED = (code: string): Uint8Array => Uint8Array.of(0x21, ...new TextEncoder().encode(code), 2, 88);
const PEER_JOINED = Uint8Array.of(0x23, 0);

afterEach(() => { document.body.replaceChildren(); });

async function hosting(): Promise<{ r: Rig; n: HTMLElement; ws: TestWs }> {
  const r = rig(undefined, { name: () => 'Wren' }, memoryStorage());
  r.h.svc.caps = 2;
  r.h.svc.resumeSessions = false;
  const n = r.mount();
  click(n, LOBBY_SHOW_ID);
  await run(r, 500);
  const ws = r.h.svc.sockets[0] as TestWs;
  click(n, LOBBY_HOST_ID);
  return { r, n, ws };
}

function rename(n: HTMLElement, name: string): void {
  const input = q(n, 'displayName') as HTMLInputElement;
  input.value = name;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const listedNames = (ws: TestWs): string[] =>
  ws.sent.filter((m) => m[0] === OPEN).map((m) => new TextDecoder().decode(decodeRoomOpen(m)?.name));

describe('a new name while my game is open', () => {
  it('reopens the listed game under the new name', async () => {
    const { r, n, ws } = await hosting();
    ws.serve(CREATED('QWE234'));
    await run(r, 50);
    rename(n, 'Brook');
    await run(r, 50);
    expect(frames(ws, LEAVE)).toBe(1);
    expect(listedNames(ws)).toEqual(['Wren', 'Brook']);
    ws.serve(CREATED('ASD567'));
    await run(r, 50);
    expect(q(n, 'lobbyMine').textContent).toContain('Your game is open');
    r.unmounts.forEach((u) => { u(); });
  });

  it('also when the first one is still opening', async () => {
    const { r, n, ws } = await hosting();
    rename(n, 'Brook');
    ws.serve(CREATED('QWE234')); // the answer to the game already left
    await run(r, 50);
    expect(q(n, 'lobbyMine').textContent).toBe('Opening your game...');
    ws.serve(CREATED('ASD567'));
    await run(r, 50);
    expect(listedNames(ws)).toEqual(['Wren', 'Brook']);
    expect(q(n, 'lobbyMine').textContent).toContain('Your game is open');
    r.unmounts.forEach((u) => { u(); });
  });

  it('a name changed while the link is down is the one the game comes back with', async () => {
    const { r, n, ws } = await hosting();
    ws.serve(CREATED('QWE234'));
    await run(r, 50);
    ws.drop(1006);
    rename(n, 'Brook');
    await run(r, 3000);
    expect(listedNames(r.h.svc.sockets[1] as TestWs)).toEqual(['Brook']);
    r.unmounts.forEach((u) => { u(); });
  });

  it('leaves the game alone once somebody is joining it, or a match is on', async () => {
    const { r, n, ws } = await hosting();
    ws.serve(CREATED('QWE234'));
    ws.serve(PEER_JOINED);
    await run(r, 50);
    rename(n, 'Brook');
    ws.serve(matchStart(0, 7, r.h.svc));
    await run(r, 50);
    rename(n, 'Ashe');
    await run(r, 50);
    expect(frames(ws, LEAVE)).toBe(0);
    expect(frames(ws, OPEN)).toBe(1);
    r.unmounts.forEach((u) => { u(); });
  });
});
