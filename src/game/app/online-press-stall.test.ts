import { describe, expect, it } from 'vitest';
import { Cmd, createMatch, FramePacer, LockstepSession, ROLLBACK_WINDOW, type Command } from '@core/index';
import { createFakePair } from '../../testing/net/fake-transport';
import { FakeRelay } from '../../testing/net/fake-relay';
import { KeyboardAgent } from '../input/keyboard-agent';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';
import { negotiatedSetup } from './online-new-moves-kit';

/**
 * A session takes no new command while it waits for the peer (online-survives-random-play-1228). Two real sessions as the
 * app builds them and the real keyboard agent: what is pressed and let go during such a wait must reach both sims as it
 * was pressed, so that two presses are never one long hold.
 */

const clock = { ms: 0 };
const setup = negotiatedSetup(new FakeRelay(clock, 3), clock).host;

function pair() {
  const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
  const peers = ([0, 1] as const).map((side) => {
    const world = createMatch(setup);
    const session = new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, adaptive: false, inputDelay: 4, rollbackWindow: ROLLBACK_WINDOW });
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, clock: () => session.simTick });
    let skipNext = false;
    const pacer = Object.assign(new FramePacer(), { shouldSkip: () => { const now = skipNext; skipNext = false; return now; } });
    const deps: OnlineStepDeps = { world, session, agent, pacer, pacing: true, playOnce: undefined, launch: undefined, pause: () => undefined };
    const key = (type: 'down' | 'up', code: string): void => { agent.handle({ type, code, shiftKey: false, ctrlKey: false, repeat: false }); };
    /** The next update is one the pacer leaves out. */
    const skip = (): void => { skipNext = true; };
    return { session, key, skip, step: () => stepOnline(deps) };
  });
  const [host, guest] = peers as [(typeof peers)[number], (typeof peers)[number]];
  const both = (rounds: number): void => {
    for (let i = 0; i < rounds; i++) { net.advance(); host.step(); guest.step(); }
  };
  /** The host hears nothing from the guest and runs on until it has to wait. */
  const stall = (): void => {
    for (let i = 0; i < 20; i++) host.step();
    const at = host.session.simTick;
    host.step();
    expect(host.session.simTick, 'the host is waiting').toBe(at);
  };
  return { host, guest, both, stall };
}

/** How many times `bit` goes from up to down, and from down to up, in one side's confirmed commands. */
function edges(log: readonly number[], bit: Command): [number, number] {
  let down = 0;
  let up = 0;
  log.forEach((c, i) => {
    const was = ((log[i - 1] ?? 0) & bit) !== 0;
    const is = (c & bit) !== 0;
    if (is && !was) down++;
    if (!is && was) up++;
  });
  return [down, up];
}

/** The direction in each command where `bit` goes from up to down. */
function directions(log: readonly number[], bit: Command): number[] {
  const all = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
  return log.flatMap((c, i) => ((c & bit) !== 0 && ((log[i - 1] ?? 0) & bit) === 0 ? [c & all] : []));
}

/** Digit1 is the first attack, KeyQ Guard, ArrowDown a direction. */
describe('Online: keys pressed while the session waits for the peer', () => {
  it('two quick taps are two presses', () => {
    const m = pair();
    m.both(40);
    m.stall();
    for (let i = 0; i < 2; i++) {
      m.host.key('down', 'Digit1');
      m.host.step();
      m.host.key('up', 'Digit1');
      m.host.step();
    }
    m.both(60);
    for (const p of [m.host, m.guest]) expect(edges(p.session.commandLog()[0], Cmd.primary)).toEqual([2, 2]);
  });

  it('a held button let go and pressed again is let go in the sim too', () => {
    const m = pair();
    m.both(40);
    m.host.key('down', 'KeyQ');
    m.both(10);
    m.stall();
    m.host.key('up', 'KeyQ');
    m.host.step();
    m.host.key('down', 'KeyQ');
    m.host.step();
    m.both(60);
    m.host.key('up', 'KeyQ');
    m.both(20);
    for (const p of [m.host, m.guest]) expect(edges(p.session.commandLog()[0], Cmd.guard)).toEqual([2, 2]);
  });

  it('one tap is still one press, and a button held through the wait is one hold', () => {
    const m = pair();
    m.both(40);
    m.host.key('down', 'KeyQ');
    m.both(10);
    m.stall();
    m.host.key('down', 'Digit1');
    m.host.step();
    m.host.key('up', 'Digit1');
    for (let i = 0; i < 10; i++) m.host.step();
    m.both(60);
    for (const p of [m.host, m.guest]) {
      expect(edges(p.session.commandLog()[0], Cmd.primary)).toEqual([1, 1]);
      expect(edges(p.session.commandLog()[0], Cmd.guard)).toEqual([1, 0]);
    }
  });

  it('a direction let go during the wait still goes with the press made with it', () => {
    const m = pair();
    m.both(40);
    m.host.key('down', 'ArrowDown');
    m.both(10);
    m.stall();
    m.host.key('down', 'Digit1');
    m.host.step();
    m.host.key('up', 'Digit1');
    m.host.key('up', 'ArrowDown');
    m.host.step();
    m.both(60);
    const log = m.guest.session.commandLog()[0];
    const at = log.findIndex((c) => (c & Cmd.primary) !== 0);
    expect((log[at] ?? 0) & Cmd.down).toBe(Cmd.down);
  });

  it('the direction waits with a press whose button was still down when the wait began', () => {
    const m = pair();
    m.both(40);
    m.host.key('down', 'Digit1');
    m.both(10);
    m.stall();
    m.host.key('up', 'Digit1');
    m.host.step();
    m.host.key('down', 'ArrowDown');
    m.host.key('down', 'Digit1');
    m.host.step();
    m.host.key('up', 'Digit1');
    m.host.key('up', 'ArrowDown');
    m.host.step();
    m.both(60);
    const log = m.guest.session.commandLog()[0];
    expect(edges(log, Cmd.primary)).toEqual([2, 2]);
    const second = log.reduce((at, c, i) => ((c & Cmd.primary) !== 0 && ((log[i - 1] ?? 0) & Cmd.primary) === 0 ? i : at), -1);
    expect((log[second] ?? 0) & Cmd.down).toBe(Cmd.down);
  });

  it('a direction let go right after a paced-out update still goes with the press made on it', () => {
    const m = pair();
    m.both(40);
    m.host.key('down', 'ArrowDown');
    m.host.key('down', 'Digit1');
    m.host.skip();
    m.host.step();
    m.host.key('up', 'Digit1');
    m.host.key('up', 'ArrowDown');
    m.both(60);
    for (const p of [m.host, m.guest]) expect(directions(p.session.commandLog()[0], Cmd.primary)).toEqual([Cmd.down]);
  });

  /** Taps `code`, with `held` down around it, while the host waits. */
  const tap = (m: ReturnType<typeof pair>, code: string, held?: string): void => {
    if (held !== undefined) m.host.key('down', held);
    m.host.key('down', code);
    m.host.step();
    m.host.key('up', code);
    if (held !== undefined) m.host.key('up', held);
    m.host.step();
  };

  it('a press made with no direction is not given the direction of the next one', () => {
    const m = pair();
    m.both(40);
    m.stall();
    tap(m, 'Digit1');
    tap(m, 'Digit1', 'ArrowDown');
    m.both(60);
    for (const p of [m.host, m.guest]) expect(directions(p.session.commandLog()[0], Cmd.primary)).toEqual([0, Cmd.down]);
  });

  it('two different buttons keep their own directions', () => {
    const m = pair();
    m.both(40);
    m.stall();
    tap(m, 'Digit1', 'ArrowDown');
    tap(m, 'KeyQ');
    m.both(60);
    for (const p of [m.host, m.guest]) {
      expect(directions(p.session.commandLog()[0], Cmd.primary)).toEqual([Cmd.down]);
      expect(directions(p.session.commandLog()[0], Cmd.guard)).toEqual([0]);
    }
  });

  it('a button held from a later press does not come early with the direction of an earlier one', () => {
    const m = pair();
    m.both(40);
    m.stall();
    tap(m, 'Digit1');
    m.host.key('down', 'ArrowDown');
    m.host.key('down', 'KeyQ');
    m.host.step();
    m.both(60);
    expect(directions(m.guest.session.commandLog()[0], Cmd.guard)).toEqual([Cmd.down]);
  });
});
