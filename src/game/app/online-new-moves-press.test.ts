import { describe, expect, it } from 'vitest';
import { Cmd, createMatch, FramePacer, LockstepSession, ROLLBACK_WINDOW, SimEventKind, type SimEvent } from '@core/index';
import { KeyboardAgent } from '../input/keyboard-agent';
import { PlayOnce } from '../net/play-once';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import { FakeRelay } from '../../testing/net/fake-relay';
import { createFakePair } from '../../testing/net/fake-transport';
import { negotiatedSetup, replayLog } from './online-new-moves-kit';

/** Online's update-by-update edges: a move confirmed late with no tick left to step, and a move tapped around a stall. */

const clock = { ms: 0 };
const setup = negotiatedSetup(new FakeRelay(clock, 3), clock).host;

function pair() {
  const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
  const peers = ([0, 1] as const).map((side) => {
    const world = createMatch(setup);
    const session = new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, adaptive: false, inputDelay: 3, rollbackWindow: ROLLBACK_WINDOW });
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, clock: () => session.simTick });
    const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: undefined, launch: undefined, pause: () => undefined };
    const key = (type: 'down' | 'up', ...codes: string[]): void => {
      for (const code of codes) agent.handle({ type, code, shiftKey: false, ctrlKey: false, repeat: false });
    };
    return { session, key, step: () => stepOnline(deps) };
  });
  const [host, guest] = peers as [(typeof peers)[number], (typeof peers)[number]];
  const both = (rounds: number): void => {
    for (let i = 0; i < rounds; i++) { net.advance(); host.step(); guest.step(); }
  };
  /**
   * `who` runs alone until it stalls, the peer catches up, and `codes` are tapped on the update that follows. `lead`
   * starts a melee swing shortly before the stall, so it is still winding up when the tap after it lands.
   */
  const tapAfterStall = (who: typeof host, other: typeof host, codes: readonly string[], lead = false): void => {
    for (let i = 0; i < 20; i++) {
      if (lead && i === 9) who.key('down', 'Digit1');
      who.step();
    }
    const stalledAt = who.session.simTick;
    who.step();
    expect(who.session.simTick, 'the peer is stalled').toBe(stalledAt);
    for (let i = 0; i < 5; i++) { net.advance(); other.step(); }
    net.advance();
    net.advance();
    who.key('down', ...codes);
    who.step();
    who.key('up', ...codes, 'Digit1');
  };
  return { host, guest, both, tapAfterStall };
}

describe('stepOnline: a move that resolves on an update that steps nothing', () => {
  it('is still presented when a correction surfaces it at the end of the match', () => {
    // The host runs ahead to the last tick on predicted input; the peer's Cleanse arrives afterwards, when no tick is left to step.
    const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
    const peers = ([0, 1] as const).map((side) => {
      const world = createMatch(setup);
      const session = new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, adaptive: false, inputDelay: 3, rollbackWindow: ROLLBACK_WINDOW, tickLimit: 150 });
      const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, clock: () => session.simTick });
      const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: new PlayOnce(), launch: undefined, pause: () => undefined };
      const shown: SimEvent[] = [];
      const step = (): void => { shown.push(...(stepOnline(deps).events ?? [])); };
      return { session, agent, shown, step };
    });
    const [host, guest] = peers as [(typeof peers)[number], (typeof peers)[number]];
    while (guest.session.simTick < 143) { net.advance(); host.step(); guest.step(); }
    for (let i = 0; i < 20; i++) host.step();
    expect(host.session.simTick, 'the host has predicted up to the limit').toBe(150);
    guest.agent.handle({ type: 'down', code: 'Equal', shiftKey: false, ctrlKey: false, repeat: false });
    for (let i = 0; i < 20; i++) { net.advance(); guest.step(); host.step(); }
    expect(host.session.status).toBe('ended');
    const cleanses = (events: readonly SimEvent[]) => events.filter((e) => e.kind === SimEventKind.cleanse).map((e) => e.tick);
    expect(cleanses(replayLog(setup, host.session.commandLog()).events)).toHaveLength(1);
    expect(cleanses(host.shown)).toEqual(cleanses(guest.shown));
  });
});

describe('stepOnline: a new move tapped around a stall', () => {
  it('a Guard tap still feints the melee wind-up', () => {
    const m = pair();
    m.both(80);
    m.tapAfterStall(m.host, m.guest, ['KeyQ'], true);
    m.both(60);
    expect(replayLog(setup, m.host.session.commandLog()).feints[0]).toHaveLength(1);
    expect(replayLog(setup, m.guest.session.commandLog()).feints[0], 'it reached the peer').toHaveLength(1);
  });

  it('a Down + Cleanse tap still cleanses the partner, not the caster', () => {
    const m = pair();
    m.both(100);
    m.tapAfterStall(m.guest, m.host, ['ArrowDown', 'Equal']);
    m.both(60);
    const cleanses = replayLog(setup, m.host.session.commandLog()).events.filter((e) => e.kind === SimEventKind.cleanse);
    expect(cleanses).toHaveLength(1);
    expect(cleanses[0]?.['team']).toBe(1);
    expect(cleanses[0]?.['target'], 'the partner branch').toBeDefined();
  });
});

describe('known fault in src/core/net/session.ts (LockstepSession.raiseInputDelay)', () => {
  // The gap ticks a delay raise inserts carry NO_COMMAND, so a held button is released for a tick and pressed again: a held
  // Guard then counts as a fresh press (it feints or cancels on its own). Not fixed here: the session is src/core.
  it.fails('a Guard held through an adaptive delay raise stays held', () => {
    const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
    const [host, guest] = ([0, 1] as const).map(
      (side) => new LockstepSession({ world: createMatch(setup), side, transport: side === 0 ? net.a : net.b, inputDelay: 3, rollbackWindow: ROLLBACK_WINDOW }),
    ) as [LockstepSession, LockstepSession];
    const both = (): void => { net.advance(); host.update(Cmd.guard); guest.update(0); };
    for (let i = 0; i < 100; i++) both();
    for (let i = 0; i < 80; i++) host.update(Cmd.guard); // the peer goes quiet: the host stalls and raises its delay
    for (let i = 0; i < 100; i++) both();
    expect(host.inputDelay).toBeGreaterThan(3);
    expect(host.commandLog()[0].slice(10).filter((c) => (c & Cmd.guard) === 0)).toEqual([]);
  });
});
