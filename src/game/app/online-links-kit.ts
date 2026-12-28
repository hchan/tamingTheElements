/**
 * Two whole Online players in one process (online-rematch-rejoin-check-1227), for rematches, cut links and hidden tabs: two real
 * QuickScreens with real clients and transports, and a headless arena that wires the session the way the Arena scene does
 * (rollback, KeyboardAgent, PlayOnce, fixed-step driver, catch-up, linger, end delay). No Phaser: effects, HUD and audio are not
 * here. The caller passes the network in (src/testing/net/online-link-net.ts, which this file does not import), mocks
 * `boot/phaser-config` with `createGame` and runs vitest's fake timers (the linger and the end delay use them).
 */
import { vi } from 'vitest';
import {
  CatchUp, createMatch, createRenderView, FramePacer, LockstepSession, ROLLBACK_WINDOW, SIM_VERSION,
  TeamField, type MatchSetup, type SimWorld,
} from '@core/index';
import { KeyboardAgent } from '../input/keyboard-agent';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import { lingerSession } from '../net/linger';
import { driverLimits } from '../net/online-tuning';
import { PlayOnce } from '../net/play-once';
import { OnlineClient, type OnlineDeps } from '../net/ws/online-client';
import { buildMatchEnd } from '../scenes/arena-logic';
import { detectMatchEnd, scheduleMatchEnd } from '../scenes/arena-match-end';
import { stepOnline } from '../scenes/arena-online-step';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import type { GameHandle } from './game-handle';
import { quickMatchScreen } from './online-quick';
import { memoryStorage, WALL } from './online-quick-kit';
import { QUICK_STATUS_ID } from './online-quick-view';

const STEP_MS = 20;

/** The network's end for one player. */
export interface LinkPlayer {
  matches: number;
  deps(): OnlineDeps;
  cut(ms: number, relaySees?: boolean): void;
  replayOld(): number;
}

export interface LinkNetwork {
  readonly h: { readonly clock: { readonly ms: number }; after(ms: number, fn: () => void): () => void };
  join(): LinkPlayer;
  step(ms: number): Promise<void>;
}

/** The keys a player holds: by match number (from 0) and the tick the next command is stamped for. */
export type Keys = (match: number, stamp: number) => readonly string[];

export class HeadlessArena implements GameHandle {
  readonly setup: MatchSetup;
  readonly world: SimWorld;
  readonly session: LockstepSession;
  readonly matchId: number;
  end: MatchEnd | undefined;
  destroyed = false;
  private readonly agent: KeyboardAgent;
  private readonly driver: FixedStepDriver;
  private readonly cleanups: (() => void)[] = [];
  private readonly down = new Set<string>();
  private onDestroy: (() => void) | undefined;
  private over = false;
  readonly events = { once: (_event: string, fn: () => void): void => { this.onDestroy = fn; } };

  constructor(launch: ArenaLaunch, now: () => number, keys: (stamp: number) => readonly string[]) {
    const net = launch.net;
    const setup = launch.setup;
    if (!net) throw new Error('not an Online launch');
    this.setup = setup;
    this.matchId = net.match ?? 0;
    this.world = createMatch(setup);
    const view = createRenderView(this.world);
    const session = new LockstepSession({
      world: this.world, side: net.side, transport: net.input, match: this.matchId, rollbackWindow: ROLLBACK_WINDOW,
      ...(net.tickLimit === undefined ? {} : { tickLimit: net.tickLimit }),
      ...(net.inputDelay === undefined ? {} : { inputDelay: net.inputDelay }),
      ...(net.batchEvery === undefined ? {} : { batchEvery: net.batchEvery }),
    });
    this.session = session;
    this.agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, assist: setup.flags.yAssist, clock: () => view.actionBar(net.side)?.tick ?? 0 });
    const playOnce = new PlayOnce();
    const pacer = new FramePacer();
    const catchUp = new CatchUp();
    let lastStepped = false;
    const advance = (): void => {
      if (this.over) return;
      this.press(keys(session.nextStampTick));
      const r = stepOnline({ world: this.world, view, session, agent: this.agent, pacer, pacing: false, playOnce, launch, pause: (why) => { this.driver.pause(why); } });
      if (r.stepped !== undefined) lastStepped = r.stepped;
      if (!r.events) return;
      const outcome = detectMatchEnd(r.events, session);
      if (!outcome) return;
      this.over = true;
      this.driver.pause('ended');
      this.cleanups.push(lingerSession(session, net.batchEvery));
      const end = buildMatchEnd(outcome.over, session.winner, this.world.state.teams[TeamField.activeSlot] ?? 0, []);
      launch.onDecided?.(end);
      scheduleMatchEnd({ setTimeout, clearTimeout, onEnd: () => { this.end = end; launch.onEnd?.(end); }, fadeOut: () => undefined, stageFade: false, cleanups: this.cleanups });
    };
    this.driver = new FixedStepDriver({ tick: () => { advance(); catchUp.repay(lastStepped, () => { advance(); return lastStepped; }); }, now, ...driverLimits(true) });
  }

  private press(codes: readonly string[]): void {
    const want = new Set(codes);
    for (const code of want) if (!this.down.has(code)) this.agent.handle({ type: 'down', code, shiftKey: false, ctrlKey: false, repeat: false });
    for (const code of this.down) if (!want.has(code)) this.agent.handle({ type: 'up', code, shiftKey: false, ctrlKey: false, repeat: false });
    this.down.clear();
    for (const code of want) this.down.add(code);
  }

  /** One animation frame. */
  frame(): void {
    if (!this.destroyed) this.driver.frame();
  }

  /** The tab's visibilitychange, as the Arena scene and the keyboard source see it. */
  visibility(hidden: boolean): void {
    this.session.setHidden(hidden);
    this.agent.releaseAll();
    this.down.clear();
  }

  destroy(): void {
    this.destroyed = true;
    for (const off of this.cleanups.splice(0)) off();
    queueMicrotask(() => this.onDestroy?.());
  }
}

export class Player {
  readonly node = document.createElement('div');
  readonly arenas: HeadlessArena[] = [];
  /** Every status line and failure text the screen showed, in order. */
  readonly said: string[] = [];
  hidden = false;
  keys: Keys = () => [];
  /** The tab's session storage: it outlives a reload (`OnlineWorld.reload`). */
  /** Kept over `reload`, as the browser keeps them. */
  readonly local = memoryStorage();
  readonly tab = memoryStorage();

  constructor(readonly link: LinkPlayer) {}

  get arena(): HeadlessArena | undefined {
    const a = this.arenas.at(-1);
    return a?.destroyed ? undefined : a;
  }

  /** What the screen says now: the failure box, else the status line. */
  get text(): string {
    const fail = this.node.querySelector<HTMLElement>('#quickFailure');
    if (fail && !fail.hidden) return fail.textContent;
    return this.node.querySelector(`#${QUICK_STATUS_ID}`)?.textContent ?? '';
  }

  can(id: string): boolean {
    const e = this.node.querySelector<HTMLElement & { disabled?: boolean }>(`#${id}`);
    return !!e && !e.hidden && !e.disabled;
  }

  click(id: string): void {
    const e = this.node.querySelector<HTMLElement>(`#${id}`);
    if (!e || e.hidden) throw new Error(`no ${id} on screen: ${this.text}`);
    e.click();
  }

  pick(heroes: readonly string[]): void {
    heroes.forEach((h, i) => {
      const sel = this.node.querySelector<HTMLSelectElement>(`#quickRace${String(i + 1)}`);
      if (!sel) throw new Error('no picker');
      sel.value = h;
      sel.dispatchEvent(new Event('change'));
    });
  }
}

export class OnlineWorld {
  readonly players: readonly [Player, Player];
  private readonly unmounts: (() => void)[] = [];
  private readonly offs = new Map<Player, () => void>();

  constructor(private readonly net: LinkNetwork) {
    this.players = [this.mount(), this.mount()];
  }

  private mount(): Player {
    const p = new Player(this.net.join());
    document.body.append(p.node);
    this.open(p);
    return p;
  }

  private open(p: Player): void {
    const h = this.net.h;
    const screen = quickMatchScreen({
      client: () => new OnlineClient(p.link.deps()),
      simVersion: SIM_VERSION,
      now: () => h.clock.ms,
      wallNow: () => WALL + h.clock.ms,
      after: (ms, fn) => h.after(ms, fn),
      storage: p.local,
      tabStorage: p.tab,
    });
    screen.mount(p.node);
    const off = (): void => { screen.unmount(); };
    this.unmounts.push(off);
    this.offs.set(p, off);
  }

  /** The page is built again in the same tab: the old screen goes (its arena with it) and a new one opens. */
  reload(side: 0 | 1): void {
    const p = this.players[side];
    this.offs.get(p)?.();
    p.node.replaceChildren();
    this.open(p);
  }

  createGame(host: HTMLElement, launch: ArenaLaunch): HeadlessArena {
    const p = this.players.find((x) => x.node.contains(host));
    if (!p) throw new Error('an arena for nobody');
    const match = p.arenas.length;
    const arena = new HeadlessArena(launch, () => this.net.h.clock.ms, (stamp) => p.keys(match, stamp));
    p.arenas.push(arena);
    p.link.matches = p.arenas.length;
    return arena;
  }

  /** One 20 ms step: the network, the page's timers, then a frame in each visible tab. */
  async step(): Promise<void> {
    await this.net.step(STEP_MS);
    vi.advanceTimersByTime(STEP_MS);
    for (const p of this.players) {
      if (!p.hidden) p.arena?.frame();
      if (p.text !== p.said.at(-1)) p.said.push(p.text);
    }
  }

  async run(ms: number): Promise<void> {
    for (let t = 0; t < ms; t += STEP_MS) await this.step();
  }

  /** Steps until `done`; throws what both screens say when it takes longer than `maxMs` (a hang). */
  async until(what: string, done: () => boolean, maxMs: number): Promise<void> {
    for (let t = 0; t <= maxMs; t += STEP_MS) {
      if (done()) return;
      await this.step();
    }
    const state = this.players.map((p) => `"${p.text}" ${p.arena ? `tick ${String(p.arena.session.simTick)} ${p.arena.session.status}` : 'no arena'}`);
    throw new Error(`hung at ${what}: ${state.join(' | ')}`);
  }

  /** The player's tab goes to the background (no animation frames) or comes back. */
  setHidden(side: 0 | 1, hidden: boolean): void {
    const p = this.players[side];
    p.hidden = hidden;
    p.arena?.visibility(hidden);
  }

  dispose(): void {
    for (const off of this.unmounts) off();
    document.body.replaceChildren();
  }
}
