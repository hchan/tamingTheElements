/**
 * The network between two whole Online clients (online-rematch-rejoin-check-1227): the real RelayCore, each player's link with
 * delay, jitter, loss and stalls, and a link that can be cut. No DOM: the screens and arenas are in
 * src/game/app/online-links-kit.ts.
 */
import { seedSfc32, SIM_VERSION } from '../../core';
import { decodeText, encodeText, RelayCore } from '../../core/relay';
import { InMemoryStore } from '../../core/relay/testing';
import type { OnlineDeps } from '../../game/net/ws/online-client';
import { FrameType } from '../../game/net/ws/wire';
import { ctor, Harness, TestWs } from './fake-online-service';

/** One player's link to the relay; the delay is one way, so a press crosses it twice to reach the other player. */
export interface Conditions {
  readonly latencyMs: number;
  readonly jitterMs: number;
  /** Chance that a match frame (BATCH or SETUP) is lost on one leg. */
  readonly loss: number;
  /** Every `stallEveryMs` one player at a time gets and sends nothing for `stallMs`, then everything at once. */
  readonly stallEveryMs?: number;
  readonly stallMs?: number;
}

const SWEEP_MS = 5000;

interface Due {
  readonly at: number;
  /** Frame text; undefined = the socket closes. */
  readonly text: string | undefined;
  readonly code?: number;
}

interface Wire {
  readonly ws: TestWs;
  readonly id: string;
  readonly player: NetPlayer;
  readonly up: Due[];
  readonly down: Due[];
  /** Cut: nothing more travels either way. */
  dead: boolean;
}

/** One player as the network sees them. */
export class NetPlayer {
  /** How many matches this player has had an arena for; the caller counts. */
  matches = 0;
  downUntil = 0;
  stallUntil = 0;
  /** Every input frame the service sent this player, with the match count it arrived in. */
  readonly frames: { readonly match: number; readonly text: string }[] = [];

  constructor(private readonly net: LinkNet) {}

  /** The client's dependencies: its sockets and HTTP calls go through this player's link. */
  deps(): OnlineDeps {
    return this.net.depsFor(this);
  }

  /** The player's network goes away for `ms`. `relaySees` false: the relay still thinks the old socket is up (half open). */
  cut(ms: number, relaySees = true): void {
    this.net.cut(this, ms, relaySees);
  }

  /** Hands the player, once more, the input frames of every earlier match: very late packets. Returns how many. */
  replayOld(): number {
    return this.net.replayOld(this);
  }
}

const isMatchFrame = (b: Uint8Array): boolean => b[0] === FrameType.batch || b[0] === FrameType.setup;

export class LinkNet {
  readonly h = new Harness();
  private readonly wires: Wire[] = [];
  private readonly players: NetPlayer[] = [];
  private readonly core: RelayCore;
  private readonly rng;
  private stalls = 0;
  private readonly ctx;

  constructor(seed: number, private readonly link: Conditions, options: { readonly chat?: boolean; readonly rematch?: boolean } = {}) {
    this.rng = seedSfc32(seed, 'links');
    this.core = new RelayCore(new InMemoryStore(() => this.h.clock.ms), {
      send: (id, text) => { this.queue(id, 'down', text); },
      close: (id, code) => { this.queue(id, 'down', undefined, code); },
    }, options);
    let lcg = seed;
    this.ctx = { now: () => this.h.clock.ms, randomInt: (n: number) => { lcg = (Math.imul(lcg, 1103515245) + 12345) >>> 0; return lcg % n; } };
    const svc = this.h.svc;
    svc.simVersion = SIM_VERSION;
    const accept = svc.accept.bind(svc);
    svc.accept = (ws) => {
      const w = this.wires.find((x) => x.ws === ws);
      if (w && this.h.clock.ms < w.player.downUntil) { w.dead = true; ws.drop(1006); ws.emit('error'); return; }
      accept(ws);
    };
    svc.onFrame = (ws, b) => {
      const w = this.wires.find((x) => x.ws === ws);
      if (w && !(isMatchFrame(b) && this.lost())) this.queue(w.id, 'up', encodeText(b));
    };
  }

  join(): NetPlayer {
    const p = new NetPlayer(this);
    this.players.push(p);
    return p;
  }

  depsFor(p: NetPlayer): OnlineDeps {
    const h = this.h;
    const fetch = h.svc.fetch;
    return h.deps(true, {
      fetch: (u, i) => (h.clock.ms < p.downUntil ? Promise.reject(new TypeError('offline')) : fetch(u, i)),
      WebSocket: ctor((url) => {
        const ws = new TestWs(url, h.svc);
        const w: Wire = { ws, id: `c${String(this.wires.length)}`, player: p, up: [], down: [], dead: false };
        this.wires.push(w);
        ws.addEventListener('close', () => { if (!w.dead) this.queue(w.id, 'up', undefined); });
        return ws;
      }),
    });
  }

  cut(p: NetPlayer, ms: number, relaySees: boolean): void {
    p.downUntil = this.h.clock.ms + ms;
    for (const w of this.wires) {
      if (w.player !== p || w.dead || w.ws.readyState === 3) continue;
      w.dead = true;
      w.up.length = w.down.length = 0;
      if (relaySees) void this.core.handleClose(w.id, this.ctx);
      w.ws.drop(1006);
    }
  }

  replayOld(p: NetPlayer): number {
    const old = p.frames.filter((f) => f.match < p.matches);
    const w = [...this.wires].reverse().find((x) => x.player === p && !x.dead && x.ws.readyState === 1);
    if (!w) return 0;
    for (const f of old) w.ws.emit('message', { data: f.text });
    return old.length;
  }

  private lost(): boolean {
    return this.link.loss > 0 && this.rng.chance(this.link.loss);
  }

  private queue(id: string, dir: 'up' | 'down', text: string | undefined, code?: number): void {
    const w = this.wires[Number(id.slice(1))];
    if (!w || w.dead) return;
    const bytes = dir === 'down' && text !== undefined ? decodeText(text) : undefined;
    if (bytes && isMatchFrame(bytes)) {
      if (this.lost()) return;
      if (bytes[0] === FrameType.batch) w.player.frames.push({ match: w.player.matches, text: text ?? '' });
    }
    const q = w[dir];
    const jitter = this.link.jitterMs > 0 ? this.rng.int(this.link.jitterMs + 1) : 0;
    // TCP: never out of order.
    const at = Math.max(q.at(-1)?.at ?? 0, this.h.clock.ms + this.link.latencyMs + jitter);
    q.push({ at, text, ...(code === undefined ? {} : { code }) });
  }

  private async pump(): Promise<void> {
    const now = this.h.clock.ms;
    for (let moved = true; moved; ) {
      moved = false;
      for (const w of this.wires) {
        if (now < w.player.stallUntil) continue;
        for (let d = w.up[0]; d && d.at <= now; d = w.up[0]) {
          w.up.shift();
          moved = true;
          if (d.text === undefined) await this.core.handleClose(w.id, this.ctx);
          else await this.core.handle(w.id, d.text, this.ctx);
        }
        for (let d = w.down[0]; d && d.at <= now; d = w.down[0]) {
          w.down.shift();
          moved = true;
          if (d.text === undefined) w.ws.drop(d.code ?? 1000);
          else if (w.ws.readyState === 1) w.ws.emit('message', { data: d.text });
          await this.h.flush();
        }
      }
    }
  }

  /** Timers, stalls, what is due on the links, and the relay's housekeeping, `ms` further on. */
  async step(ms: number): Promise<void> {
    await this.h.step(ms);
    const now = this.h.clock.ms;
    const every = this.link.stallEveryMs;
    if (every !== undefined && now % every === 0) {
      const p = this.players[this.stalls++ % this.players.length];
      if (p) p.stallUntil = now + (this.link.stallMs ?? 0);
    }
    await this.pump();
    if (now % SWEEP_MS === 0) await this.core.sweep(this.ctx);
  }
}
