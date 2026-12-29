import { SIM_VERSION } from '@core/index';
import { OnlineClient } from '../net/ws/online-client';
import { Harness, type TestWs } from '../../testing/net/fake-online-service';
import { FakeRelay } from '../../testing/net/fake-relay';
import type { ReportSession } from '../net/ws/match-report';
import { quickMatchScreen, type QuickDeps } from './online-quick';
import { QUICK_STATUS_ID } from './online-quick-view';
import type { LobbyDeps } from './online-lobby';

export const WALL = 1_700_000_000_000;
export const FORBIDDEN = /\b(classic|arcade|ruleset|capture|room|friend)\b/i;

export function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => { m.clear(); },
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, v); },
  };
}

export interface Rig {
  h: Harness;
  storage: Storage;
  clients: OnlineClient[];
  mount: () => HTMLElement;
  unmounts: Array<() => void>;
  /** The computer sleeps: the wall clock moves, the timers' clock does not. */
  sleep: (ms: number) => void;
}

export function rig(lobby?: LobbyDeps, liveLobby?: { readonly name: () => string }, nameStorage?: Storage, deployedSim?: QuickDeps['deployedSim']): Rig {
  const h = new Harness();
  h.svc.simVersion = SIM_VERSION;
  h.svc.relay = new FakeRelay(h.clock, 3);
  const storage = memoryStorage();
  const clients: OnlineClient[] = [];
  const unmounts: Array<() => void> = [];
  let asleep = 0;
  const sleep = (ms: number): void => { asleep += ms; };
  const mount = (): HTMLElement => {
    const node = document.createElement('div');
    document.body.append(node);
    const s = quickMatchScreen({
      client: () => {
        const c = new OnlineClient(h.deps());
        clients.push(c);
        return c;
      },
      simVersion: SIM_VERSION,
      now: () => h.clock.ms,
      wallNow: () => WALL + h.clock.ms + asleep,
      after: (ms, fn) => h.after(ms, fn),
      storage,
      lobby,
      liveLobby,
      nameStorage,
      deployedSim,
    });
    s.mount(node);
    unmounts.push(() => { s.unmount(); });
    return node;
  };
  return { h, storage, clients, mount, unmounts, sleep };
}

export const q = (n: HTMLElement, id: string): HTMLElement => {
  const e = n.querySelector<HTMLElement>(`#${id}`);
  if (!e) throw new Error(`no #${id}`);
  return e;
};
export const shown = (n: HTMLElement, id: string): boolean => !q(n, id).hidden;
export const click = (n: HTMLElement, id: string): void => { q(n, id).click(); };
export const say = (n: HTMLElement): string => q(n, QUICK_STATUS_ID).textContent;
export const frames = (w: TestWs, op: number): number => w.sent.filter((m) => m[0] === op).length;

/** Advances virtual time in 50 ms steps, delivering the relay between steps. */
export async function run(r: Rig, ms: number): Promise<void> {
  for (let t = 0; t < ms; t += 50) {
    await r.h.step(50);
    r.h.svc.relay?.advance();
  }
  await r.h.flush();
}

/** Two screens matched through the queue, both Ready, the arena running on both. */
export async function play(r: Rig): Promise<[HTMLElement, HTMLElement]> {
  const a = r.mount();
  const b = r.mount();
  click(a, 'quickFind');
  await r.h.flush();
  click(b, 'quickFind');
  await r.h.flush();
  r.h.svc.wire(r.h.svc.sockets[0] as TestWs, r.h.svc.sockets[1] as TestWs);
  await run(r, 100);
  click(a, 'quickReady');
  click(b, 'quickReady');
  await run(r, 3000);
  return [a, b];
}

/** What the arena would hand the screen: a session that has one checkpoint (tick 50) with `hash`, ended at tick 120. */
export const sessionWith = (hash: number, extra: Partial<ReportSession> = {}): ReportSession & { forfeit: () => void; stats: { packetsReceived: number } } => ({
  forfeit: () => undefined, // leaving a fight gives it up
  stats: { packetsReceived: 0 }, // nothing from an opponent, so leaving this stub records no loss
  simTick: 120,
  forfeitReason: undefined,
  desync: undefined,
  checkpoints: () => [[50, hash]],
  hashAt: (t) => (t === 120 ? 999 : undefined),
  ...extra,
});
