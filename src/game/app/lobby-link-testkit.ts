import type { FakeLobbyConnection } from '../net/ws/fake-lobby-relay';
import { PROTOCOL_VERSION } from '../net/ws/online-client';
import type { LobbyLink } from './online-lobby';

/** Wire a fake relay connection to a LobbyLink: sends drain the frames the relay queued back. */
export function relayLink(conn: FakeLobbyConnection): { link: LobbyLink; deliver: (frame: Uint8Array) => void; flush: () => void } {
  let listener: ((b: Uint8Array) => void) | undefined;
  let seen = 0;
  const flush = (): void => { while (seen < conn.sent.length) listener?.(conn.sent[seen++] as Uint8Array); };
  const link: LobbyLink = {
    send: (f) => { conn.send(f); flush(); },
    onFrame: (fn) => { listener = fn; return () => { listener = undefined; }; },
  };
  return { link, deliver: (frame) => { listener?.(frame); }, flush };
}

/** The relay's welcome frame advertising `caps`. */
export const welcomeFrame = (caps: number): Uint8Array => Uint8Array.of(0x02, PROTOCOL_VERSION, 0, 0, 0, 1, 0, caps, 0);
