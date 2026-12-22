import { SIM_VERSION } from '@core/index';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { guestTokenStore } from '../platform/guest-token-store';
import { onlineConfig } from '../net/ws/config';
import type { LobbyDeps } from './online-lobby';
import { ensureDisplayName, type NameStorage } from './display-name';
import { OnlineClient } from '../net/ws/online-client';
import { safeLocalStorage } from '../platform/storage/local-save-store';

export interface QuickDeps {
  readonly client: () => OnlineClient;
  readonly simVersion: number;
  /** Monotonic milliseconds. */
  readonly now: () => number;
  /** Wall-clock milliseconds (the resting deadline survives a reload). */
  readonly wallNow: () => number;
  /** One-shot timer; returns its canceller. */
  readonly after: (ms: number, fn: () => void) => () => void;
  readonly storage: Storage | undefined;
  /** Open games list. Absent in the browser build until the service offers the lobby (lobby-08-backend-request). */
  readonly lobby?: LobbyDeps;
  /** Open games over a socket of their own (online-lobby-link.ts); the saved display name goes on the game I host. */
  readonly liveLobby?: { readonly name: () => string };
  /** Where the editable display name is saved; absent = no name field on the screen. */
  readonly nameStorage?: NameStorage;
  /** Dev flag `?ff=vsMontage` (default off): plays the match-end montage on the result heading. */
  readonly flags?: Pick<UiFlags, 'vsMontage'>;
}

export function browserDeps(): QuickDeps {
  const config = onlineConfig();
  return {
    client: () => new OnlineClient({
      config,
      fetch: (u, i) => fetch(u, i),
      WebSocket,
      simVersion: SIM_VERSION,
      now: () => performance.now(),
      after: (ms, fn) => {
        const id = setTimeout(fn, ms);
        return () => { clearTimeout(id); };
      },
      random: () => Math.random(),
      guestStore: guestTokenStore(safeStorage(), () => Date.now()),
    }),
    simVersion: SIM_VERSION,
    now: () => performance.now(),
    wallNow: () => Date.now(),
    after: (ms, fn) => {
      const id = setTimeout(fn, ms);
      return () => { clearTimeout(id); };
    },
    storage: safeStorage(),
    nameStorage: safeStorage(),
    flags: getUiFlags(window.location.search),
    liveLobby: { name: () => ensureDisplayName(safeStorage(), (n) => Math.floor(Math.random() * n)) },
  };
}

/** Alias kept for existing importers; see safeLocalStorage. */
export const safeStorage = safeLocalStorage;
