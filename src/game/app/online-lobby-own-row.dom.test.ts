// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import { FakeLobbyRelay } from '../net/ws/fake-lobby-relay';
import { PROTOCOL_VERSION } from '../net/ws/online-client';
import { relayLink, welcomeFrame } from './lobby-link-testkit';
import { mountLobby, type MountedLobby } from './online-lobby';
import { LOBBY_CANCEL_ID, LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';

const POLL_MS = 5_000;

afterEach(() => { document.body.replaceChildren(); });

function screen(): { lobby: MountedLobby; press: (id: string) => void; poll: () => void; rows: () => (string | null)[] } {
  const clock = { t: 10_000 };
  const relay = new FakeLobbyRelay({ now: () => clock.t, lobby: true });
  const { link, deliver } = relayLink(relay.connect());
  let tick: () => void = () => undefined;
  const node = document.createElement('div');
  document.body.append(node);
  const lobby = mountLobby(node, {
    link, cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 }, now: () => clock.t,
    after: (_ms, fn) => { tick = fn; return () => undefined; }, name: () => 'Wren', element: () => 1,
  });
  deliver(welcomeFrame(relay.caps));
  return {
    lobby,
    press: (id) => { node.querySelector<HTMLButtonElement>(`#${id}`)?.click(); },
    poll: () => { clock.t += POLL_MS; tick(); },
    rows: () => [...node.querySelectorAll(`#${LOBBY_LIST_ID} li`)].map((n) => n.textContent),
  };
}

describe('the open games list never offers my own closed game', () => {
  it('stays away after I host and cancel again before the next list arrives', () => {
    const s = screen();
    s.poll();
    s.press(LOBBY_HOST_ID);
    s.poll(); // the list now holds my game
    s.press(LOBBY_CANCEL_ID);
    expect(s.rows().join()).not.toContain('Wren');
    s.press(LOBBY_HOST_ID);
    s.press(LOBBY_CANCEL_ID);
    expect(s.rows().join()).not.toContain('Wren');
    s.lobby.stop();
  });
});
