import { NET, PROTOCOL_VERSION, fail, hello, ok } from './online-handshake';
import { ABNORMAL_CLOSE, closeFailure } from './close-failure';
import type { OnlineDeps, OnlineEvent, OnlineFailure, OnlineResult, WsLike } from './online-types';
import { decodeLobby } from './lobby-codec';
import { BINARY_TYPE, gatewayEvent, inboundBytes } from './inbound';
import { decodeFrame } from './wire';

/** [choice] Wait for WELCOME this long. */
export const HELLO_TIMEOUT_MS = 10_000;

export type Dialled = { ws: WsLike; sessionId: number; resumed: boolean; caps: number };

/** What the handshake needs from its owner; the owner keeps all connection state. */
export interface HandshakeHost {
  /** The live socket (for the redial 1006 count). */
  current(): WsLike | undefined;
  reconnecting(): boolean;
  countRedialAbnormal(): void;
  event(e: OnlineEvent): void;
  welcomeBytes(b: Uint8Array): void;
  errorFailure(code: number, retryAfterSec: number): OnlineFailure;
  /** WELCOME accepted: adopt the socket. */
  accepted(ws: WsLike, v: Dialled): void;
  /** After the handshake finished, a close and a message belong to the owner. */
  closed(ws: WsLike, code: number | undefined): void;
  message(ws: WsLike, data: unknown): void;
}

/** One socket attempt: open, HELLO, WELCOME. Never rejects; a failure closes the socket. */
export function handshake(d: OnlineDeps, host: HandshakeHost, url: string, resume: number): Promise<OnlineResult<Dialled>> {
  return new Promise((resolve) => {
    let ws: WsLike;
    try {
      ws = new d.WebSocket(url);
    } catch {
      resolve(fail(NET));
      return;
    }
    ws.binaryType = BINARY_TYPE;
    let done = false;
    const cancel = d.after(HELLO_TIMEOUT_MS, () => { finish(fail(NET)); });
    const finish = (r: OnlineResult<Dialled>): void => {
      if (done) return;
      done = true;
      cancel();
      if (r.ok) host.accepted(ws, r.value);
      else {
        try { ws.close(); } catch { /* already closed */ }
      }
      resolve(r);
    };
    ws.addEventListener('open', () => {
      try { ws.send(hello(d.simVersion, resume)); } catch { finish(fail(NET)); }
    });
    ws.addEventListener('error', () => { finish(fail(NET)); });
    ws.addEventListener('close', (ev) => {
      if (host.reconnecting() && ev.code === ABNORMAL_CLOSE && ws !== host.current()) host.countRedialAbnormal();
      if (done) host.closed(ws, ev.code);
      else finish(fail(closeFailure(ev.code))); // No ERROR frame arrived: the close code is only a hint.
    });
    ws.addEventListener('message', (ev) => {
      if (done) { host.message(ws, ev.data); return; }
      const gw = gatewayEvent(ev.data); if (gw) { host.event(gw); finish(fail(NET)); return; } // A gateway notice instead of WELCOME: this attempt fails fast.
      const b = inboundBytes(ev.data);
      const w = b && decodeLobby(b);
      const e = b && decodeFrame(b);
      if (b && w?.t === 'welcome' && w.ver === PROTOCOL_VERSION) host.welcomeBytes(b);
      if (w?.t === 'welcome') finish(w.ver === PROTOCOL_VERSION ? ok({ ws, sessionId: w.sessionId, resumed: w.resumed, caps: w.caps }) : fail({ kind: 'update-needed' }));
      else if (e?.t === 'error') finish(fail(host.errorFailure(e.code, e.retryAfterSec)));
    });
  });
}
