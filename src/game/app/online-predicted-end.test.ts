import { describe, expect, it } from 'vitest';
import {
  ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, characterId, Cmd, createMatch, EntityFlag, EntityKind, FramePacer, LockstepSession, MAX_ENTITIES, ROLLBACK_WINDOW, SimEventKind,
  type SimEvent, type SimWorld,
} from '@core/index';
import { KeyboardAgent } from '../input/keyboard-agent';
import { PlayOnce } from '../net/play-once';
import { detectMatchEnd } from '../scenes/arena-match-end';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import { createFakePair } from '../../testing/net/fake-transport';
import { replayLog } from './online-new-moves-kit';
import { onlineSetup } from './online-pick';

/**
 * The Arena ends on the `matchEnded` event of `stepOnline` (`detectMatchEnd`), and with rollback that event can come from a
 * predicted tick. The result is not a guess all the same: Online plays Arcade rules only, where the round is decided by a KO
 * or the clock and `matchEnded` follows after fixed KO and round-end phases, far longer than the rollback window. So the
 * other player's late input can change the predicted ticks, but not who won or when. Pinned here: if a ruleset or a phase
 * length ever brings the two closer than the window, the Arena has to wait for the session's confirmed `ended` instead.
 */

const setup = onlineSetup({ race: characterId('curomo'), seed: 5 }, { race: characterId('rokcore'), seed: 5 });

/** The last round: the guest needs one more, and the host's hero starts nearly beaten. */
const lastRound = (hostHp: (max: number) => number) => (world: SimWorld): void => {
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.roundsWon] = 1;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (((s.flags[id] ?? 0) & EntityFlag.alive) === 0 || s.kind[id] !== EntityKind.character || s.team[id] !== 0) continue;
    s.hp[id] = hostHp(s.maxHp[id] ?? 0);
    s.restCap[id] = s.hp[id] ?? 0;
  }
};

/** The guest's script: step down to the host's height, then one shot. */
const SHOT = [
  { from: 80, to: 88, code: 'ArrowDown', cmd: Cmd.down },
  { from: 100, to: 104, code: 'Digit2', cmd: Cmd.secondary },
] as const;

const endOf = (events: readonly SimEvent[]) => events.filter((e) => e.kind === SimEventKind.matchEnded).map((e) => [e.tick, e['winner']]);

describe.each([
  { how: 'a KO', prepare: lastRound(() => 1), script: SHOT, decidedBy: SimEventKind.ko },
  { how: 'the round clock', prepare: lastRound((max) => max - 1), script: [], decidedBy: SimEventKind.timeOver },
])('a match that ends by $how, shown from a predicted tick', ({ prepare, script, decidedBy }) => {
  it('keeps its result when the late input differs from the prediction', () => {
    // The same match with no prediction: where it ends, so the guest can fall silent just before.
    const idle = Array.from({ length: 6000 }, () => 0);
    const scripted = idle.map((_, t) => script.find((k) => t >= k.from && t < k.to)?.cmd ?? 0);
    const planned = replayLog(setup, [idle, scripted], prepare).events;
    const endTick = planned.find((e) => e.kind === SimEventKind.matchEnded)?.tick ?? -1;
    expect(endTick, 'the script ends the match').toBeGreaterThan(0);
    expect(planned.some((e) => e.kind === decidedBy), 'and ends it this way').toBe(true);

    const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
    const peers = ([0, 1] as const).map((side) => {
      const world = createMatch(setup);
      prepare(world);
      const session = new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, adaptive: false, inputDelay: 3, rollbackWindow: ROLLBACK_WINDOW });
      const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, clock: () => session.simTick });
      const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: new PlayOnce(), launch: undefined, pause: () => undefined };
      const key = (type: 'down' | 'up', ...codes: string[]): void => {
        for (const code of codes) agent.handle({ type, code, shiftKey: false, ctrlKey: false, repeat: false });
      };
      const seen: SimEvent[] = [];
      /** One update as the Arena runs it; true when its end check fires. */
      const step = (): boolean => {
        const events = stepOnline(deps).events;
        if (!events) return false;
        seen.push(...events);
        return detectMatchEnd(events, session) !== undefined;
      };
      return { session, key, step, seen };
    });
    const [host, guest] = peers as [(typeof peers)[number], (typeof peers)[number]];
    while (guest.session.simTick < endTick - 6) {
      net.advance();
      for (const k of script) {
        if (guest.session.nextStampTick === k.from) guest.key('down', k.code);
        if (guest.session.nextStampTick === k.to) guest.key('up', k.code);
      }
      host.step();
      guest.step();
    }
    let ended = false;
    for (let i = 0; i < 30 && !ended; i++) {
      net.advance();
      ended = host.step();
    }
    expect(ended, 'the Arena ends here').toBe(true);
    expect(host.session.status, 'on a tick the session has not confirmed').not.toBe('ended');
    const shownEnd = endOf(host.seen);
    expect(shownEnd).toEqual([[endTick, 1]]);
    const decidedAt = host.seen.find((e) => e.kind === decidedBy)?.tick ?? Number.POSITIVE_INFINITY;
    expect(endTick - decidedAt, 'decided longer ago than any prediction reaches').toBeGreaterThan(ROLLBACK_WINDOW);

    // The guest was not idle after all: its late commands rewrite the predicted ticks.
    const rollbacks = host.session.stats.rollbacks;
    guest.key('down', 'ArrowLeft', 'KeyQ', 'Digit1', 'Digit9');
    for (let i = 0; i < 40; i++) {
      net.advance();
      guest.step();
      host.session.update(0); // once ended, the Arena only lingers on the session
    }
    expect(host.session.stats.rollbacks, 'the prediction was wrong').toBeGreaterThan(rollbacks);
    expect([host.session.status, guest.session.status]).toEqual(['ended', 'ended']);
    expect([host.session.winner, guest.session.winner]).toEqual([1, 1]);
    expect(endOf(replayLog(setup, host.session.commandLog(), prepare).events)).toEqual(shownEnd);
    expect(endOf(guest.seen)).toEqual(shownEnd);
  });
});
