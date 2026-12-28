// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/index';
import { errorFrame, matchStart, type TestWs } from '../../testing/net/fake-online-service';
import { FakeLobbyRelay } from '../net/ws/fake-lobby-relay';
import { PROTOCOL_VERSION } from '../net/ws/online-client';
import { click, frames, q, rig, run, shown, type Rig } from './online-quick-kit';
import { UPDATE_TEXT } from './online-quick-model';
import { mountLobby, LOBBY_TICK_MS, type MountedLobby } from './online-lobby';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_CANCEL_ID, LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';
import { relayLink, welcomeFrame } from './lobby-link-testkit';

/** The open-games journey (invite-journey-works-1228): host, join, cancel, a dropped list connection. */

const OPEN = 0x26;
const CREATED = (): Uint8Array => Uint8Array.of(0x21, ...new TextEncoder().encode('QWE234'), 2, 88);

afterEach(() => { document.body.replaceChildren(); });

/** One open-games list over the fake relay, with a clock that drives the 1 s ticks. */
function list(relay: FakeLobbyRelay, clock: { t: number }, name: string): { root: HTMLElement; lobby: MountedLobby; tick: (n?: number) => void } {
  const { link, deliver, flush } = relayLink(relay.connect());
  const timers: Array<() => void> = [];
  const root = document.createElement('div');
  document.body.append(root);
  const lobby = mountLobby(root, {
    link, cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 }, now: () => clock.t,
    after: (_ms, fn) => { timers.push(fn); return () => { timers.length = 0; }; },
    name: () => name, element: () => 1,
  });
  const tick = (n = 1): void => {
    for (let i = 0; i < n; i++) { clock.t += LOBBY_TICK_MS; timers.splice(0).forEach((f) => { f(); }); flush(); }
  };
  deliver(welcomeFrame(relay.caps));
  tick();
  return { root, lobby, tick };
}

function world(): { relay: FakeLobbyRelay; clock: { t: number } } {
  const clock = { t: 10_000 };
  return { clock, relay: new FakeLobbyRelay({ now: () => clock.t, lobby: true }) };
}

const rowsText = (root: HTMLElement): string => [...root.querySelectorAll('.onlineLobbyRow')].map((r) => r.textContent).join('|');

/** The Online screen with the open games shown and my game up. */
async function hosting(): Promise<{ r: Rig; n: HTMLElement; ws: TestWs }> {
  const r = rig(undefined, { name: () => 'Wren' });
  r.h.svc.caps = 2;
  const n = r.mount();
  click(n, LOBBY_SHOW_ID);
  await run(r, 500);
  const ws = r.h.svc.sockets[0] as TestWs;
  click(n, LOBBY_HOST_ID);
  return { r, n, ws };
}

describe('open games: host, cancel, join', () => {
  it('a game I cancelled is not offered back to me as a game to join', () => {
    const { relay, clock } = world();
    const a = list(relay, clock, 'Wren');
    q(a.root, LOBBY_HOST_ID).click();
    a.tick(6); // a list reply that holds my own game
    q(a.root, LOBBY_CANCEL_ID).click();
    expect(rowsText(a.root)).toBe('');
    expect(q(a.root, LOBBY_LIST_ID).textContent).toContain('No open games yet');
    a.lobby.stop();
  });

  it('a Join button stays the same button from one second to the next, so a click on it is not lost', () => {
    const { relay, clock } = world();
    const host = list(relay, clock, 'Ashe');
    q(host.root, LOBBY_HOST_ID).click();
    const guest = list(relay, clock, 'Wren');
    const btn = guest.root.querySelector<HTMLButtonElement>('.onlineLobbyJoin') as HTMLButtonElement;
    btn.focus();
    guest.tick(7); // redraws, and at least one new list reply
    expect(guest.root.querySelector('.onlineLobbyJoin')).toBe(btn);
    expect(document.activeElement).toBe(btn);
    // A second game arrives on top: the button already there is not rebuilt.
    const other = list(relay, clock, 'Brook');
    q(other.root, LOBBY_HOST_ID).click();
    guest.tick(6);
    expect([...guest.root.querySelectorAll('.onlineLobbyName')].map((e) => e.textContent)).toEqual(['Brook', 'Ashe']);
    expect(guest.root.querySelectorAll('.onlineLobbyJoin')[1]).toBe(btn);
    btn.click();
    expect(guest.root.querySelector('#lobbyNote')?.textContent).toBe('Joining...');
    for (const x of [host, guest, other]) x.lobby.stop();
  });

  it('a note that has not changed is not written again (a screen reader would repeat it)', () => {
    const { clock } = world();
    const relay = new FakeLobbyRelay({ now: () => clock.t, lobby: false });
    const a = list(relay, clock, 'Wren');
    const text = a.root.querySelector('#lobbyNote')?.firstChild;
    expect(text?.textContent).toContain('not available');
    a.tick(2);
    expect(a.root.querySelector('#lobbyNote')?.firstChild).toBe(text);
    a.lobby.stop();
  });
});

describe('open games on the Online screen', () => {
  it('Cancel pressed just as somebody joins still gives both the hero pick', async () => {
    const { r, n, ws } = await hosting();
    ws.serve(CREATED());
    await run(r, 50);
    click(n, LOBBY_CANCEL_ID); // the join got to the relay first
    ws.serve(matchStart(0, 7, r.h.svc));
    ws.serve(errorFrame(6)); // the relay's answer to my leave: no open game to close
    await run(r, 200);
    expect(shown(n, 'quickReady')).toBe(true);
    expect(q(n, 'quickFailure').hidden).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a dropped list connection opens my game again instead of waiting for nobody', async () => {
    const { r, n, ws } = await hosting();
    r.h.svc.resumeSessions = false; // no match to resume: the connection had only the list
    ws.serve(CREATED());
    await run(r, 50);
    ws.drop(1006); // the relay takes the game down with the connection
    await run(r, 3000);
    const next = r.h.svc.sockets[1] as TestWs;
    expect(frames(next, OPEN)).toBe(1);
    expect(q(n, 'lobbyMine').textContent).toBe('Opening your game...');
    next.serve(CREATED());
    await run(r, 50);
    expect(q(n, 'lobbyMine').textContent).toContain('Your game is open');
    r.unmounts.forEach((u) => { u(); });
  });

  it('a dropped list connection with no game of mine opens none', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = 2;
    r.h.svc.resumeSessions = false;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await run(r, 3000);
    expect(frames(r.h.svc.sockets[1] as TestWs, OPEN)).toBe(0);
    expect(q(n, 'lobbyMine').hidden).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });
});

/** We deploy often, so a page left open is often older than the service: only a reload helps, and nothing may keep trying. */
describe('open games on a page from before a deploy', () => {
  async function shownList(svcCaps = 2): Promise<{ r: Rig; n: HTMLElement }> {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.caps = svcCaps;
    r.h.svc.resumeSessions = false;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    return { r, n };
  }

  async function toldToReload(r: Rig, n: HTMLElement): Promise<void> {
    expect(q(n, 'quickFailure').textContent).toBe(UPDATE_TEXT);
    expect(shown(n, 'quickReload')).toBe(true);
    expect(n.querySelector('#lobby')).toBeNull();
    expect(n.querySelector(`#${LOBBY_SHOW_ID}`)).toBeNull();
    const { sockets } = r.h.svc;
    const traffic = (): number[] => sockets.map((w) => w.sent.length);
    const before = traffic();
    await run(r, 60_000);
    expect(traffic()).toEqual(before); // no new socket, no further polling
    expect(sockets.map((w) => w.readyState)).toEqual(sockets.map(() => 3));
    r.unmounts.forEach((u) => { u(); });
  }

  it('a newer protocol when the list opens', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.serverVer = PROTOCOL_VERSION + 1;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 3000);
    await toldToReload(r, n);
  });

  it('a newer protocol found when the list connection comes back', async () => {
    const { r, n } = await shownList();
    r.h.svc.serverVer = PROTOCOL_VERSION + 1;
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await run(r, 3000);
    await toldToReload(r, n);
  });

  it('a newer game version, as the service answers a Host or Join', async () => {
    const { r, n } = await shownList();
    click(n, LOBBY_HOST_ID);
    (r.h.svc.sockets[0] as TestWs).serve(errorFrame(0x000a));
    await run(r, 500);
    await toldToReload(r, n);
  });
});
