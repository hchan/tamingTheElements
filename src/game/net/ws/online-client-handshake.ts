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
  /** A HELLO with a session id was given up unanswered: the service may still get it, late. */
  resumeAbandoned(): void;
  /** After the handshake finished, a close and a message belong to the owner. */
  closed(ws: WsLike, code: number | undefined): void;
  message(ws: WsLike, data: unknown): void;
}

/**
 * One socket attempt: open, HELLO, WELCOME. Never rejects; a failure closes the socket. It is given up after `HELLO_TIMEOUT_MS`
 * or when `signal` aborts, and a socket given up does nothing more, whatever still reaches it.
 */
export function handshake(d: OnlineDeps, host: HandshakeHost, url: string, resume: number, signal: AbortSignal = new AbortController().signal): Promise<OnlineResult<Dialled>> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(fail(NET));
      return;
    }
    let ws: WsLike;
    try {
      ws = new d.WebSocket(url);
    } catch {
      resolve(fail(NET));
      return;
    }
    ws.binaryType = BINARY_TYPE;
    let done = false, helloSent = false, gaveUp = false;
    const giveUp = (): void => {
      if (done) return;
      gaveUp = true;
      if (helloSent && resume !== 0) host.resumeAbandoned();
      finish(fail(NET));
    };
    const cancel = d.after(HELLO_TIMEOUT_MS, giveUp);
    signal.addEventListener('abort', giveUp);
    const finish = (r: OnlineResult<Dialled>): void => {
      if (done) return;
      done = true;
      cancel();
      signal.removeEventListener('abort', giveUp);
      if (r.ok) host.accepted(ws, r.value);
      else {
        try { ws.close(); } catch { /* already closed */ }
      }
      resolve(r);
    };
    ws.addEventListener('open', () => {
      if (done) return;
      try {
        ws.send(hello(d.simVersion, resume));
        helloSent = true;
      } catch {
        finish(fail(NET));
      }
    });
    ws.addEventListener('error', () => { finish(fail(NET)); });
    ws.addEventListener('close', (ev) => {
      if (gaveUp) return; // Our own close of a slow attempt is not a dropped link.
      if (host.reconnecting() && ev.code === ABNORMAL_CLOSE && ws !== host.current()) host.countRedialAbnormal();
      if (done) host.closed(ws, ev.code);
      else finish(fail(closeFailure(ev.code))); // No ERROR frame arrived: the close code is only a hint.
    });
    ws.addEventListener('message', (ev) => {
      if (gaveUp) return;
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
