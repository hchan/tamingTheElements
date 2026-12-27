/**
 * Two Online players in one process, as the browser wires them: the setup comes out of the real pick exchange and handshake
 * (QuickSetup over WebSocketTransport and the in-memory relay), then each side runs a real LockstepSession with rollback, a
 * real KeyboardAgent, `stepOnline` and PlayOnce over a seeded link with delay, jitter and loss. Only keys are scripted.
 * The callers pass the in-memory relay and link in (src/testing), so this file imports none of it.
 */
import {
  characterId,
  Cmd,
  createMatch,
  createRenderView,
  EntityFlag,
  EntityKind,
  FramePacer,
  hash,
  LockstepSession,
  MAX_ENTITIES,
  ROLLBACK_WINDOW,
  step,
  type Command,
  type MatchSetup,
  type SimEvent,
  type SimWorld,
} from '@core/index';
import { CastDetector } from '../audio/cast-sounds';
import { onlineSetup } from './online-pick';
import { QuickSetup, type QuickSetupResult } from './online-quick-setup';
import { KeyboardAgent } from '../input/keyboard-agent';
import { PlayOnce } from '../net/play-once';
import { clientBatchEvery, startInputDelay } from '../net/online-tuning';
import { WebSocketTransport } from '../net/ws/transport';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';

const SEED = 5;

export interface Relay {
  readonly a: ConstructorParameters<typeof WebSocketTransport>[0];
  readonly b: ConstructorParameters<typeof WebSocketTransport>[0];
  advance(): void;
}

export interface Link {
  readonly a: ConstructorParameters<typeof LockstepSession>[0]['transport'];
  readonly b: ConstructorParameters<typeof LockstepSession>[0]['transport'];
  advance(): void;
}

/** Water (melee wind-up, Freeze), fire (shot, Ember), air (Gale) against earth (shot, Stoneskin), water (Freeze), fire. */
const PICKS = [
  { race: characterId('curomo'), bench: [characterId('sindarosa'), characterId('wispera')] },
  { race: characterId('rokcore'), bench: [characterId('morblass'), characterId('lavax')] },
] as const;

/** The setup both peers negotiate, and the same one built directly, so a test can pin that they match. */
export function negotiatedSetup(relay: Relay, clock: { ms: number }): { readonly host: MatchSetup; readonly join: MatchSetup; readonly direct: MatchSetup } {
  const a = new WebSocketTransport(relay.a, () => clock.ms);
  const b = new WebSocketTransport(relay.b, () => clock.ms);
  const qa = new QuickSetup(a.control, 0, SEED);
  const qb = new QuickSetup(b.control, 1, SEED);
  qa.ready(PICKS[0]);
  qb.ready(PICKS[1]);
  let x: QuickSetupResult = 'waiting';
  let y: QuickSetupResult = 'waiting';
  for (let i = 0; i < 100 && (x === 'waiting' || y === 'waiting'); i++) {
    clock.ms += 50;
    relay.advance();
    a.tick();
    b.tick();
    x = qa.poll();
    y = qb.poll();
  }
  if (x === 'waiting' || y === 'waiting' || x.t !== 'go' || y.t !== 'go') throw new Error('the handshake did not finish');
  return { host: x.setup, join: y.setup, direct: onlineSetup({ ...PICKS[0], seed: SEED }, { ...PICKS[1], seed: SEED }) };
}

/** One key hold: from stamp tick `from`, for `ticks` command ticks. */
export type Hold = readonly [from: number, ticks: number, ...codes: string[]];

const KEY = {
  primary: 'Digit1', secondary: 'Digit2', guard: 'KeyQ', element: 'KeyV', cleanse: 'Equal', down: 'ArrowDown', left: 'ArrowLeft',
  right: 'ArrowRight', tag: 'Digit9', tag2: 'Digit0', assist: 'KeyG',
} as const;

const tap = (from: number, ...codes: string[]): Hold => [from, 4, ...codes];

/** Both players' keys: every Online new move at least once, spaced so the team's Orbs can pay for each. */
export const PLAN: readonly [readonly Hold[], readonly Hold[]] = [
  [
    tap(84, KEY.primary), tap(87, KEY.guard), // melee wind-up, then the guard feint
    [100, 30, KEY.right],
    tap(260, KEY.cleanse),
    tap(320, KEY.tag),
    tap(420, KEY.primary), tap(423, KEY.guard), // shot, then the cast cancel
    tap(500, KEY.assist), // Online offers no assist: this must do nothing
    tap(600, KEY.element), // Ember
    tap(800, KEY.tag2),
    tap(1200, KEY.element), // Gale
    [1900, 30, KEY.down, KEY.cleanse], // partner Cleanse
    tap(2100, KEY.tag),
    tap(3000, KEY.element), // Freeze
  ],
  [
    [100, 30, KEY.left],
    tap(200, KEY.secondary), tap(203, KEY.guard), // shot, then the cast cancel
    tap(260, KEY.element), // Stoneskin
    tap(320, KEY.tag),
    tap(540, KEY.assist),
    tap(700, KEY.primary), tap(760, KEY.primary),
    tap(1100, KEY.element), // Freeze
    tap(1600, KEY.tag),
    [1610, 30, KEY.down, KEY.element], // bench heal
    [2200, 30, KEY.down, KEY.cleanse], // partner Cleanse
    tap(2700, KEY.element), // Stoneskin
    tap(3150, KEY.cleanse), // self Cleanse
  ],
];

export const MATCH_TICKS = 3200;

export const BAD_NET = { latency: 4, jitter: 3, loss: 0.08, duplicate: 0.03, reorder: 0.03, reorderDelay: 4 };

export interface Peer {
  readonly world: SimWorld;
  readonly session: LockstepSession;
  /** Every event this peer handed to its effects, sounds and announcer. */
  readonly shown: SimEvent[];
  /** The ability cast sounds it played (`sound:team`), spotted from the action bars as the Arena does. */
  readonly casts: string[];
}

function castListener(world: SimWorld, out: string[]): () => void {
  const view = createRenderView(world);
  const detector = new CastDetector();
  return () => {
    for (const c of detector.detectCasts(view)) out.push(`${c.id}:${String(c.team)}`);
  };
}

export interface PlayOptions {
  /** Both players' keys; PLAN when not given. */
  readonly plan?: readonly [readonly Hold[], readonly Hold[]];
  /** The match's tick limit; MATCH_TICKS when not given. */
  readonly ticks?: number;
  /** The keyboard agent reads the game clock from the view, as the Arena does (default: the sim tick). */
  readonly gameClock?: boolean;
}

/** Drives the two peers over `net` until both sessions end (or the wall budget runs out). */
export function playOnline(setups: { readonly host: MatchSetup; readonly join: MatchSetup }, net: Link, options: PlayOptions = {}): readonly [Peer, Peer] {
  const { plan = PLAN, ticks: limit = MATCH_TICKS, gameClock = false } = options;
  const peers = ([0, 1] as const).map((side) => {
    const world = createMatch(side === 0 ? setups.host : setups.join);
    const session = new LockstepSession({
      world, side, transport: side === 0 ? net.a : net.b, rollbackWindow: ROLLBACK_WINDOW, tickLimit: limit,
      inputDelay: startInputDelay(4), batchEvery: clientBatchEvery(3),
    });
    const view = createRenderView(world);
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, assist: (side === 0 ? setups.host : setups.join).flags.yAssist, clock: () => (gameClock ? (view.actionBar(side)?.tick ?? 0) : session.simTick) });
    const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: new PlayOnce(), launch: undefined, pause: () => undefined };
    const down = new Set<string>();
    const shown: SimEvent[] = [];
    const casts: string[] = [];
    const listen = castListener(world, casts);
    const tick = (): void => {
      const at = session.nextStampTick;
      const want = new Set(plan[side].filter(([from, ticks]) => at >= from && at < from + ticks).flatMap(([, , ...codes]) => codes));
      for (const code of want) if (!down.has(code)) agent.handle({ type: 'down', code, shiftKey: false, ctrlKey: false, repeat: false });
      for (const code of down) if (!want.has(code)) agent.handle({ type: 'up', code, shiftKey: false, ctrlKey: false, repeat: false });
      down.clear();
      for (const code of want) down.add(code);
      const r = stepOnline(deps);
      if (!r.events) return;
      shown.push(...r.events);
      listen();
    };
    return { world, session, shown, casts, tick };
  });
  const [host, join] = peers as [(typeof peers)[number], (typeof peers)[number]];
  for (let wall = 0; wall < limit * 4 && !(host.session.status === 'ended' && join.session.status === 'ended'); wall++) {
    net.advance();
    host.tick();
    join.tick();
  }
  return [host, join];
}

export interface Replayed {
  readonly events: readonly SimEvent[];
  readonly hash: number;
  /** Ticks on which each team's melee swing, or fresh shot, vanished on a Guard press. */
  readonly feints: readonly [number[], number[]];
  readonly cancels: readonly [number[], number[]];
  /** The cast sounds a match with no prediction plays. */
  readonly casts: readonly string[];
}

/** The confirmed match, stepped once from the command log: what really happened, with no prediction in it. */
export function replayLog(setup: MatchSetup, log: readonly [readonly number[], readonly number[]], prepare?: (world: SimWorld) => void): Replayed {
  const world = createMatch(setup);
  prepare?.(world);
  const s = world.state;
  const events: SimEvent[] = [];
  const feints: [number[], number[]] = [[], []];
  const cancels: [number[], number[]] = [[], []];
  const casts: string[] = [];
  const listen = castListener(world, casts);
  const alive = (id: number): boolean => ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0;
  for (let t = 0; t < log[0].length; t++) {
    const cmds: [Command, Command] = [log[0][t] ?? 0, log[1][t] ?? 0];
    const fresh = ([0, 1] as const).map((team) => (cmds[team] & Cmd.guard) !== 0 && ((log[team][t - 1] ?? 0) & Cmd.guard) === 0);
    const before: { id: number; team: number; kind: number }[] = [];
    for (let id = 0; id < MAX_ENTITIES; id++) {
      const kind = s.kind[id] ?? 0;
      if (alive(id) && (kind === EntityKind.melee || kind === EntityKind.projectile) && (s.hitMask[id] ?? 0) === 0) before.push({ id, team: s.team[id] ?? 0, kind });
    }
    events.push(...step(world, cmds));
    listen();
    for (const e of before) {
      if (!fresh[e.team] || alive(e.id)) continue;
      (e.kind === EntityKind.melee ? feints : cancels)[e.team as 0 | 1].push(t);
    }
  }
  return { events, hash: hash(s), feints, cancels, casts };
}
