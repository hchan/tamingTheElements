import { decodeLobby, type Lobby } from './lobby-codec';
import { decodeFrame } from './wire';
import { REMATCH_NO_REMATCH } from './rematch-protocol';
import { CHAT_MAX_BYTES, validateChatText } from './chat-rules';
import { chatErrorSeq, decodeChat, encodeChat } from './chat-wire';
import type { OnlineFailure } from './online-types';

/** Pure parts of OnlineClient: timings, chat helpers, inbound classification and reconnect verdicts (no state, no I/O). */
export const PING_MS = 2000;
/** [choice, spec section 7] Reconnect window in a match (the server's grace) and while only queued or idle. */
export const MATCH_GRACE_MS = 10_000;
export const IDLE_GRACE_MS = 60_000;
export const BACKOFF_MS = [0, 1000, 2000, 4000] as const;
export const BACKOFF_MAX_MS = 30_000;

/** A peer line (validated text) and a refused own line (docs/ONLINE-PROTOCOL.md 4a: tagged ERROR, `seq` = the line's chatSeq, the socket stays open). */
export interface ChatIn { readonly seq: number; readonly text: string }
export interface ChatRefused { readonly seq: number; readonly code: number; readonly retryAfterSec: number }

/** The frame to send for one outgoing line, or undefined when the text is invalid or over the byte cap. */
export function chatFrameFor(match: number, seq: number, text: string): Uint8Array | undefined {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > CHAT_MAX_BYTES || !validateChatText(bytes, 0, bytes.length)) return undefined;
  return encodeChat(match, seq, bytes);
}

/** chatSeq is a u8 that wraps. */
export function nextChatSeq(seq: number): number { return (seq + 1) & 0xff; }

/** A peer line: only for the running match, strict length and UTF-8; anything else is dropped (undefined). */
export function chatLineIn(b: Uint8Array, chatMatch: number | undefined): ChatIn | undefined {
  const f = decodeChat(b);
  if (f === undefined || f.match !== chatMatch || !validateChatText(f.bytes, 0, f.bytes.length)) return undefined;
  return { seq: f.seq, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(f.bytes) };
}

export type Inbound =
  | { readonly k: 'lobby'; readonly w: Lobby }
  | { readonly k: 'chat-refused'; readonly e: ChatRefused }
  | { readonly k: 'quiet' }
  | { readonly k: 'error'; readonly code: number; readonly retryAfterSec: number }
  | { readonly k: 'match' };

/** Sorts one non-chat inbound frame; 'error' and 'match' still go on to the transport. */
export function classifyInbound(b: Uint8Array | undefined): Inbound {
  const w = b && decodeLobby(b);
  if (w) return { k: 'lobby', w };
  const e = b && decodeFrame(b);
  if (e?.t !== 'error') return { k: 'match' };
  const tagged = chatErrorSeq(e.detail);
  if (tagged !== undefined) return { k: 'chat-refused', e: { seq: tagged, code: e.code, retryAfterSec: e.retryAfterSec } };
  if (e.code === REMATCH_NO_REMATCH && e.detail === 0) return { k: 'quiet' };
  return { k: 'error', code: e.code, retryAfterSec: e.retryAfterSec };
}

/** A failed redial is final unless the link or the server may recover (a 401 means the session is gone). */
export function redialIsFinal(f: OnlineFailure): boolean {
  return (f.kind === 'server' && f.status === 401) || (f.kind !== 'network' && f.kind !== 'server' && f.kind !== 'bad-response');
}

/** Jittered wait: base * (1 + 0.25 * random), `random` in [0, 1). */
export function jitteredMs(base: number, random: number): number { return Math.round(base * (1 + 0.25 * random)); }
