// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import { FakeLobbyRelay, type FakeLobbyConnection } from '../net/ws/fake-lobby-relay';
import { nameBytes } from '../net/ws/lobby-protocol';
import { encodeRoomOpen } from '../net/ws/lobby-protocol';
import { PROTOCOL_VERSION } from '../net/ws/online-client';
import { mountLobby, LOBBY_TICK_MS, type MountedLobby } from './online-lobby';
import { LOBBY_CANCEL_ID, LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';
import { relayLink, welcomeFrame } from './lobby-link-testkit';
import { FORBIDDEN_ONLINE_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';

interface Rig { relay: FakeLobbyRelay; conn: FakeLobbyConnection; clock: { t: number }; lobby: MountedLobby; root: HTMLElement; tick: () => void; matches: number[] }

function rig(o: { lobby?: boolean; seed?: string[]; welcomeVer?: boolean } = {}): Rig {
  const clock = { t: 10_000 };
  const relay = new FakeLobbyRelay({ now: () => clock.t, lobby: o.lobby ?? true });
  for (const n of o.seed ?? []) {
    const other = relay.connect();
    const f = encodeRoomOpen({ element: 3, flags: 1, pingHint: 2, name: nameBytes(n) });
    if (f) other.send(f);
  }
  const conn = relay.connect();
  const { link, deliver, flush } = relayLink(conn);
  const timers: Array<() => void> = [];
  const root = document.createElement('div');
  document.body.append(root);
  const matches: number[] = [];
  const lobby = mountLobby(root, {
    link, cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 }, now: () => clock.t,
    after: (_ms, fn) => { timers.push(fn); return () => { timers.length = 0; }; },
    name: () => 'Wren', element: () => 1, onMatch: (m) => matches.push(m.matchId),
  });
  const tick = (): void => { clock.t += LOBBY_TICK_MS; timers.splice(0).forEach((f) => { f(); }); flush(); };
  deliver(welcomeFrame(relay.caps));
  tick();
  return { relay, conn, clock, lobby, root, tick, matches };
}

const q = (r: Rig, id: string): HTMLElement => r.root.querySelector(`#${id}`) as HTMLElement;
afterEach(() => { document.body.replaceChildren(); });

describe('open games list', () => {
  it('shows an empty state and Host when nobody is waiting', () => {
    const r = rig();
    expect(q(r, LOBBY_LIST_ID).textContent).toContain('No open games yet');
    expect(q(r, LOBBY_HOST_ID).hidden).toBe(false);
    expect(q(r, LOBBY_CANCEL_ID).hidden).toBe(true);
    r.lobby.stop();
  });

  it('lists other hosts with element and a Join button, and never shows forbidden words', () => {
    const r = rig({ seed: ['Ashe', 'Brook'] });
    const rows = r.root.querySelectorAll('.onlineLobbyRow');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Brook');
    expect(rows[0]?.textContent).toContain('Water');
    expect(rows[0]?.textContent).toContain('Near');
    expect(rows[0]?.querySelector('button')?.getAttribute('aria-label')).toBe('Join Brook');
    expect(r.root.textContent).not.toMatch(FORBIDDEN);
    r.lobby.stop();
  });

  it('Host opens my game, hides it from the list, and Cancel closes it', () => {
    const r = rig({ seed: ['Ashe'] });
    q(r, LOBBY_HOST_ID).click();
    expect(r.relay.roomCount).toBe(2);
    expect(q(r, 'lobbyMine').hidden).toBe(false);
    expect(q(r, LOBBY_HOST_ID).hidden).toBe(true);
    expect(q(r, LOBBY_CANCEL_ID).hidden).toBe(false);
    expect(r.root.textContent).not.toMatch(FORBIDDEN);
    q(r, LOBBY_CANCEL_ID).click();
    expect(r.relay.roomCount).toBe(1);
    expect(q(r, LOBBY_HOST_ID).hidden).toBe(false);
    r.lobby.stop();
  });

  it('does not tell a player who is already hosting to host one', () => {
    const r = rig();
    q(r, LOBBY_HOST_ID).click();
    expect(q(r, LOBBY_LIST_ID).textContent).toBe('No other open games yet.');
    r.lobby.stop();
  });

  it('stop closes my open game and removes the list', () => {
    const r = rig();
    q(r, LOBBY_HOST_ID).click();
    r.lobby.stop();
    expect(r.relay.roomCount).toBe(0);
    expect(r.root.querySelector('#lobby')).toBeNull();
  });

  it('a relay without the lobby says so and offers no Host', () => {
    const r = rig({ lobby: false });
    expect(q(r, 'lobbyNote').textContent).toContain('not available');
    expect(q(r, LOBBY_HOST_ID).hidden).toBe(true);
    r.lobby.stop();
  });

  it('Join sends a join request and shows Joining', () => {
    const r = rig({ seed: ['Ashe'] });
    (r.root.querySelector('.onlineLobbyJoin') as HTMLButtonElement).click();
    expect(q(r, 'lobbyNote').textContent).toBe('Joining...');
    expect(r.matches).toEqual([]);
    r.lobby.stop();
  });

  it('a stop during a tick leaves no timer pending', () => {
    const pending = new Set<() => void>();
    const root = document.createElement('div');
    document.body.append(root);
    const box: { lobby?: MountedLobby } = {};
    box.lobby = mountLobby(root, {
      link: { send: () => undefined, onFrame: () => () => undefined },
      cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 }, now: () => 10_000,
      after: (_ms, fn) => { pending.add(fn); return () => { pending.delete(fn); }; },
      name: () => 'Wren', element: () => 1,
      onState: () => { box.lobby?.stop(); },
    });
    expect(pending.size).toBe(1);
    [...pending].forEach((f) => { pending.delete(f); f(); });
    expect(pending.size).toBe(0);
  });
});
