/**
 * The two seams the relay needs from its host (a serverless backend, a Node process, a test). Both are async and small so a key-value
 * store with conditional writes (a conditional-put database primitive) and a "post to connection" API fit without changes.
 */

export type Json =
  null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };

export interface StoreItem {
  readonly value: Json;
  /** Increases on every write of the key; used for conditional puts. */
  readonly version: number;
}

export interface StoreListItem extends StoreItem {
  readonly key: string;
}

export interface PutOptions {
  /** `'absent'`: write only if the key does not exist. A number: write only if the stored version is exactly that. Omitted: unconditional. */
  readonly ifVersion?: number | 'absent';
  /** Absolute time after which the item may vanish (a TTL attribute). The relay also checks its own deadlines, so lazy expiry is fine. */
  readonly expiresAtMs?: number;
}

export interface Store {
  get(key: string): Promise<StoreItem | undefined>;
  /** True when written; false when the condition failed. Never throws for a failed condition. */
  put(key: string, value: Json, options?: PutOptions): Promise<boolean>;
  delete(key: string): Promise<void>;
  /** Maintenance only (`RelayCore.sweep`): keys with this prefix. A backend may implement it with a prefix query. */
  keys(prefix: string): Promise<readonly string[]>;
  /**
   * Optional: every live item whose key has this prefix, with its value and version (a backend may implement it as one prefix query,
   * eventually consistent). A store without it is read through `keys()` plus `get()`. Read per frame by the lobby, not only by maintenance.
   */
  list?(prefix: string): Promise<readonly StoreListItem[]>;
}

/** Delivery to a connection. A send to a connection that is gone may reject or be ignored; the relay swallows it. */
export interface Sender {
  /** Posts one ready-made base64 TEXT frame (v3 wire; the core encodes, the host only forwards the string). */
  send(conn: string, text: string): Promise<void> | void;
  /**
   * Close the connection. `code` (spec section 5: 4000 + the low byte of the error code) is ADVISORY: a host that cannot choose the
   * close code (API Gateway's DeleteConnection takes none) may ignore it. The ERROR frame sent before the close is the authority.
   */
  close(conn: string, code: number): Promise<void> | void;
}

/** Time and randomness are injected; the core never reads a clock or a random source. */
export interface RelayCtx {
  now(): number;
  /** Uniform integer in [0, n), n up to 2^32. */
  randomInt(n: number): number;
  /** Kill switch (spec section 5, `resting`). Present = the game is resting; the value is when to look again (0 = unknown). */
  /** Who the host authenticated this connection as (the ticket's subject). A resume must come from the same identity; omit if the host has none. */
  readonly identity?: string;
  readonly resting?: { readonly retryAfterSec: number };
}
