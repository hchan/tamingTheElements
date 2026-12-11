// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import { expectTabWraps } from '@ui/tab-wrap-kit';
import { FakeLobbyRelay } from '../net/ws/fake-lobby-relay';
import { PROTOCOL_VERSION } from '../net/ws/online-client';
import type { LobbyDeps } from './online-lobby';
import { DISPLAY_NAME_ID, DISPLAY_NAME_MSG_CLASS } from './display-name-control';
import { relayLink, welcomeFrame } from './lobby-link-testkit';
import { click, frames, memoryStorage, q, rig } from './online-quick-kit';
import { LOBBY_HOST_ID } from './online-lobby-view';
import { QUICK_BACK_ID } from './online-quick-view';
import type { TestWs } from '../../testing/net/fake-online-service';

function lobbyDeps(): { deps: LobbyDeps; relay: FakeLobbyRelay; welcome: () => void } {
  const clock = { t: 10_000 };
  const relay = new FakeLobbyRelay({ now: () => clock.t, lobby: true });
  const conn = relay.connect();
  const { link, deliver } = relayLink(conn);
  const deps: LobbyDeps = {
    link,
    cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 },
    now: () => clock.t,
    after: () => () => undefined,
    name: () => 'Wren',
    element: () => 1,
  };
  const welcome = (): void => { deliver(welcomeFrame(relay.caps)); };
  return { deps, relay, welcome };
}

afterEach(() => { document.body.replaceChildren(); });

describe('quick match screen with the open games list', () => {
  it('puts the list above Back and keeps Tab wrapping', () => {
    const r = rig(lobbyDeps().deps);
    const n = r.mount();
    const list = q(n, 'lobby');
    expect(list.nextElementSibling).toBe(q(n, QUICK_BACK_ID));
    expectTabWraps(n);
    r.unmounts.forEach((u) => { u(); });
  });

  it('is absent without a lobby dep', () => {
    const r = rig();
    const n = r.mount();
    expect(n.querySelector('#lobby')).toBeNull();
    r.unmounts.forEach((u) => { u(); });
  });

  it('Find an opponent still queues with the list mounted', async () => {
    const r = rig(lobbyDeps().deps);
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(frames(r.h.svc.sockets[0] as TestWs, 0x10)).toBe(1);
    expect(q(n, 'quickCancel').hidden).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('leaving the screen closes my hosted game', () => {
    const { deps, relay, welcome } = lobbyDeps();
    const r = rig(deps);
    const n = r.mount();
    welcome();
    q(n, LOBBY_HOST_ID).click();
    expect(relay.roomCount).toBe(1);
    r.unmounts.forEach((u) => { u(); });
    expect(relay.roomCount).toBe(0);
    expect(document.querySelector('#lobby')).toBeNull();
  });

  const withSent = (): ReturnType<typeof lobbyDeps> & { sent: Uint8Array[] } => {
    const l = lobbyDeps();
    const sent: Uint8Array[] = [];
    const deps: LobbyDeps = { ...l.deps, link: { send: (f) => { sent.push(f); l.deps.link.send(f); }, onFrame: (fn) => l.deps.link.onFrame(fn) } };
    return { ...l, deps, sent };
  };
  const openName = (sent: Uint8Array[]): string => new TextDecoder().decode(sent.find((b) => b[0] === 0x26)?.slice(6));

  it('saves a valid name from the name field and the next hosted game carries it', () => {
    const { deps, welcome, sent } = withSent();
    const store = memoryStorage();
    const r = rig(deps, undefined, store);
    const n = r.mount();
    welcome();
    const input = n.querySelector<HTMLInputElement>(`#${DISPLAY_NAME_ID}`);
    expect(input?.value).toBe('Wren');
    expect(n.querySelector(`#${DISPLAY_NAME_ID}`)?.closest('label')?.nextElementSibling).toBe(q(n, 'lobby'));
    if (!input) return;
    input.value = 'Ash Kid';
    input.dispatchEvent(new Event('change'));
    expect(store.getItem('tte.displayName')).toBe('Ash Kid');
    q(n, LOBBY_HOST_ID).click();
    expect(openName(sent)).toBe('Ash Kid');
    r.unmounts.forEach((u) => { u(); });
  });

  it('a rude name shows the message and saves nothing', () => {
    const { deps, welcome, sent } = withSent();
    const store = memoryStorage();
    const r = rig(deps, undefined, store);
    const n = r.mount();
    welcome();
    const input = n.querySelector<HTMLInputElement>(`#${DISPLAY_NAME_ID}`);
    if (!input) throw new Error('no name field');
    input.value = 'fuck';
    input.dispatchEvent(new Event('change'));
    expect(n.querySelector(`.${DISPLAY_NAME_MSG_CLASS}`)?.textContent).not.toBe('');
    expect(store.getItem('tte.displayName')).toBeNull();
    q(n, LOBBY_HOST_ID).click();
    expect(openName(sent)).toBe('Wren');
    r.unmounts.forEach((u) => { u(); });
  });
});
