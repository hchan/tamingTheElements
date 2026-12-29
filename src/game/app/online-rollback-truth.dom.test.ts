// @vitest-environment happy-dom
import {
  characterId, Cmd, createMatch, createRenderView, FramePacer, LockstepSession, ROLLBACK_WINDOW, SimEventKind, step,
  type Agent, type MatchSetup, type SimEvent,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { createFakePair } from '../../testing/net/fake-transport';
import { fakeScene } from '../fx/terrain-view-testkit';
import { publishConfirmedFight } from '../hud/result-count';
import { mountRoundView, roundState } from '../hud/round-view';
import { rollbackPlayOnce } from '../net/withdrawn';
import { LOCAL_SIDE_KEY } from '../platform/local-side';
import { detectMatchEnd } from '../scenes/arena-match-end';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import arenaSource from '../scenes/Arena.ts?raw';
import { arcadeBot } from './arcade-setup';
import { onlineSetup } from './online-pick';

/**
 * Online predicts the rival's keys and re-runs ticks when the real ones arrive. A count of events cannot take a
 * rolled-back hit out again, so the result cards must come from the fight both sides agree on: each peer's cards are held
 * against a plain run of the confirmed commands, over a network with 100 to 200 ms of delay, jitter and loss.
 */

type Side = 0 | 1;

/** Keys that change often, so the other side's prediction is often wrong, and never hurt anyone. */
const wander = (tick: number, side: Side): number => [Cmd.left, 0, Cmd.right, Cmd.up, 0][(Math.floor(tick / 7) + side * 2) % 5] ?? 0;

/** A bot that fights until `until`, then only moves: the clock decides the round. */
function fightThenWander(setup: MatchSetup, side: Side, until: number): Agent {
  const bot = arcadeBot(setup, side, 2);
  return {
    id: bot.id,
    observe: (view, tick) => (tick < until ? bot.observe(view, tick) : wander(tick, side)),
    save: () => bot.save(),
    load: (s) => { bot.load(s); },
  };
}

/** What a player got: the round and match cards, each as it came up and as it looked last, and the spoken round results. */
function screen(setup: MatchSetup, side: Side, session?: (world: ReturnType<typeof createMatch>) => LockstepSession) {
  const world = createMatch(setup);
  const view = createRenderView(world);
  const arena = fakeScene();
  const hud = fakeScene();
  // One registry for the whole game; the fake scenes have one each.
  for (const scene of [arena.scene, hud.scene]) scene.registry.set(LOCAL_SIDE_KEY, side);
  const online = session?.(world);
  publishConfirmedFight(hud.scene.registry, setup, online, ROLLBACK_WINDOW);
  const said: string[] = [];
  const consume = mountRoundView(arena.scene, hud.scene, view, (a) => { if (a.key.startsWith('roundEnded')) said.push(a.text); }, () => ({ reduceMotion: true, highContrast: false }));
  const cards: { first: string; last: string }[] = [];
  /** The tick of the last round end and of the match end. */
  const ends = { round: 0, match: 0 };
  const feed = (events: readonly SimEvent[]): void => {
    consume(events);
    for (const e of events) {
      if (e.kind === SimEventKind.roundEnded) ends.round = e.tick;
      if (e.kind === SimEventKind.matchEnded) ends.match = e.tick;
    }
    const r = roundState(hud.scene)?.result;
    if (!r) return;
    const text = [r.kicker, r.title, r.headline, ...r.lines].join(' | ');
    if (events.some((e) => e.kind === SimEventKind.roundEnded || e.kind === SimEventKind.matchEnded)) cards.push({ first: text, last: text });
    else if (r.visible && cards.length > 0) (cards[cards.length - 1] as { last: string }).last = text;
  };
  return { world, view, arena, feed, cards, ends, said, online };
}

interface Case {
  readonly name: string;
  readonly seed: number;
  readonly netSeed: number;
  /** One way, in updates of 20 ms. */
  readonly latency: number;
  /** Ticks the bots fight for before they only move. */
  readonly fightTicks: number;
}

/** Plays a whole match on two peers, then returns what each saw and what a run without prediction shows. */
function play(c: Case) {
  const team = (race: string, bench: readonly string[]) => ({ race: characterId(race), bench: bench.map((b) => characterId(b)), seed: c.seed });
  const setup = onlineSetup(team('curomo', ['sindarosa', 'wispera']), team('rokcore', ['morblass', 'lavax']));
  const net = createFakePair(c.netSeed, { latency: c.latency, jitter: 4, loss: 0.08, duplicate: 0.02, reorder: 0.03, reorderDelay: 4 });
  const peers = ([0, 1] as const).map((side) => {
    const seen = screen(setup, side, (world) => new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, rollbackWindow: ROLLBACK_WINDOW, inputDelay: 3 }));
    const session = seen.online as LockstepSession;
    const deps: OnlineStepDeps = {
      world: seen.world, view: seen.view, session, agent: fightThenWander(setup, side, c.fightTicks), pacer: new FramePacer(), pacing: false,
      playOnce: rollbackPlayOnce(seen.arena.scene, () => undefined), launch: undefined, pause: () => undefined,
    };
    let over = false;
    /** One Arena update: nothing is fed after the match ended, the session only lingers. */
    const tick = (): void => {
      if (over) { session.update(0); return; }
      const r = stepOnline(deps);
      if (!r.events) return;
      seen.feed(r.events);
      over = detectMatchEnd(r.events, session) !== undefined;
    };
    return { ...seen, side, session, tick, over: () => over };
  });
  for (let i = 0; i < 60_000 && !peers.every((p) => p.over() && p.session.status === 'ended'); i++) {
    net.advance();
    for (const p of peers) p.tick();
  }
  const log = (peers[0] as (typeof peers)[number]).session.commandLog();
  return peers.map((p) => {
    const plain = screen(setup, p.side);
    for (let t = 0; t < log[0].length; t++) {
      const events = step(plain.world, [log[0][t] ?? 0, log[1][t] ?? 0]);
      plain.feed(events);
      if (events.some((e) => e.kind === SimEventKind.matchEnded)) break;
    }
    return { side: p.side, status: p.session.status, rollbacks: p.session.stats.rollbacks, shown: p.cards, truth: plain.cards.map((x) => x.last), said: p.said, truthSaid: plain.said, ends: plain.ends };
  });
}

/** A card without its health number: a small heal in the last predicted ticks may still move that by a percent. */
const steady = (card: string): string => card.replace(/HEALTH LEFT \d+%/, 'HEALTH LEFT');

/** What a card says without the numbers: the round, the verdict, how it ended and the score. */
const verdict = (card: string): string => card.split(' | ').slice(0, 3).join(' | ');

describe.each<Case & { readonly ends: RegExp }>([
  { name: 'knockouts', seed: 7, netSeed: 3, latency: 10, fightTicks: Infinity, ends: /K\.O\./ },
  { name: 'knockouts, a shorter delay', seed: 5, netSeed: 1, latency: 5, fightTicks: Infinity, ends: /K\.O\./ },
  { name: 'time over after some blows', seed: 11, netSeed: 5, latency: 8, fightTicks: 900, ends: /TIME OVER/ },
  { name: 'time over with nobody hurt, drawn rounds', seed: 12, netSeed: 6, latency: 7, fightTicks: 0, ends: /DRAW.*TIME OVER/ },
])('result cards of an Online match: $name', (c) => {
  it('match the confirmed fight on both sides', () => {
    const [host, guest] = play(c);
    for (const p of [host, guest]) {
      if (!p) throw new Error('two peers');
      const who = `side ${String(p.side)}`;
      expect(p.status, who).toBe('ended');
      expect(p.rollbacks, `${who} predicted and re-ran`).toBeGreaterThan(0);
      expect(p.truth.length, who).toBeGreaterThanOrEqual(3);
      expect(p.truth.some((t) => c.ends.test(t)), `${who} ends this way: ${p.truth.join(' // ')}`).toBe(true);
      expect(p.shown.map((s) => s.last), who).toEqual(p.truth);
      expect(p.said, `${who} spoken round results`).toEqual(p.truthSaid);
      // The match line and banner are told from the predicted `matchEnded`: safe only while the deciding round is final by then.
      expect(p.ends.match - p.ends.round, `${who} ticks from the last round to the match end`).toBeGreaterThan(ROLLBACK_WINDOW);
      // After a K.O. the card is right as it comes up, but for the health number; on time over all its numbers may settle a moment later.
      expect(p.shown.map((s) => verdict(s.first)), who).toEqual(p.truth.map(verdict));
      for (const [i, s] of p.shown.entries()) if (!s.last.includes('TIME OVER')) expect(steady(s.first), `${who} card ${String(i)}`).toBe(steady(s.last));
    }
  }, 600_000);
});

describe('the Arena', () => {
  it('publishes the confirmed fight the result view counts', () => {
    expect(arenaSource).toContain('publishConfirmedFight(this.registry, setup, this.session, rollbackWindow)');
  });

  // The stun and snag chips still count predicted events: that is safe only while Online has no crowd control.
  it('plays Online without crowd control', () => {
    const pick = { race: characterId('curomo'), bench: [], seed: 1 };
    expect(onlineSetup(pick, pick).flags.withCrowdControl).toBeFalsy();
  });
});
