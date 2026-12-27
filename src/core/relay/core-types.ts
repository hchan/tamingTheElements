import type { ChatOutcome } from './chat';
import { MATCH_RECORD_TTL_MS } from './constants';
import type { Json } from './store';

/** Observability hook; the relay itself never ranks or punishes (spec: no cheating arbiter). */
export type RelayEvent =
  | { readonly kind: 'match-start'; readonly match: string }
  | {
      readonly kind: 'desync';
      readonly match: string;
      readonly tick: number;
      readonly by: number | 'server';
    }
  | {
      readonly kind: 'result';
      readonly match: string;
      readonly agreed: boolean;
      readonly winner: number;
      readonly ticks: number;
      readonly finalHash: number;
    }
  | { readonly kind: 'peer-gone'; readonly match: string; readonly slot: number }
  /** Counts only: never the text, never its length. */
  | {
      readonly kind: 'chat';
      readonly match: string;
      readonly slot: number;
      readonly outcome: ChatOutcome;
    };

export interface RelayOptions {
  readonly inputDelay?: number;
  readonly batchEvery?: number;
  /** Relay chat (0x70, WELCOME caps bit0). Off by default: a 0x70 frame is then a bad frame. */
  readonly chat?: boolean;
  /** Online lobby (0x24-0x27, WELCOME caps bit1). Off by default: those frames are then bad frames. The host rate-limits LOBBY_LIST (1 per 2 s per connection). */
  readonly lobby?: boolean;
  /** Rematch with the last opponent (0x28/0x29, WELCOME caps bit2, spec 4.7). Off by default: a 0x28 frame is then a bad frame. The host rate-limits REMATCH_OFFER (1 per second per connection, ERROR 9, link up). */
  readonly rematch?: boolean;
  readonly onEvent?: (e: RelayEvent) => void;
}

/** 'closed': the socket is gone and the record is being torn down; no compare-and-set expecting another state can succeed on it. */
export type ConnState = 'idle' | 'queued' | 'room' | 'match' | 'closed';
export interface ConnRec {
  sid: number;
  sim: number;
  st: ConnState;
  room: string | null;
  match: string | null;
  slot: number;
  /** When queued (ms). */
  qAt: number;
  /** When the kill switch was first seen on this connection (ms), -1 = not yet. */
  restAt: number;
  /** Identity the host authenticated this connection as (`RelayCtx.identity`), '' = none. A resume must present the same one. */
  idn: string;
}
export interface SessRec {
  conn: string;
  match: string | null;
  slot: number;
  idn: string;
}
export interface RoomRec {
  host: string;
  sim: number;
  guest: string | null;
  exp: number;
}
export type Res = readonly [winner: number, reason: number, ticks: number, finalHash: number];
export interface MatchRec {
  matchId: number;
  seed: number;
  sim: number;
  conns: [string, string];
  sids: [number, number];
  /** Time each slot's socket dropped, -1 while connected. */
  disc: [number, number];
  gone: [number, number];
  /** Pending checkpoint hashes by tick: [slot0, slot1], -1 = not yet received. */
  hashes: [tick: number, h0: number, h1: number][];
  results: [Res | null, Res | null];
  live: boolean;
  /** When the match stopped being live (ms), -1 while live. Set with `live = false` in onResult, onDesync and the onHash mismatch path. */
  endedMs: number;
  /** Rematch offers by slot (1 = offered) and the slot that offered first, -1 = none. */
  offers: [number, number];
  first: number;
}
export type QueueEntry = [conn: string, sim: number, at: number];
export interface QueueRec {
  w: QueueEntry[];
}

export const KEEP = Symbol('keep');
export const CONN_TTL_MS = MATCH_RECORD_TTL_MS;
export const MAX_PENDING_HASHES = 64;
export const MATCH_COUNTER_KEY = 'matchctr';
export const sessKey = (sid: number): string => `sess:${String(sid)}`;
export const asJson = (v: unknown): Json => v as Json;
export type ErrorCodeOrHost = { readonly err: number } | { readonly host: string };
export const structuredCopy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
