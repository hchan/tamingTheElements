import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd, type Command } from '../sim/commands';
import { hash } from '../sim/hash';
import { createMatch, type MatchSetup } from '../sim/match';
import { LockstepSession, type LockstepOptions } from './session';
import type { Transport } from './transport';

/**
 * What a raised input delay puts on the ticks it adds (online-held-guard-gap-1227): what is still held, and never a
 * release or a second press of its own.
 */

const setup = (arcade: boolean): MatchSetup => ({
  simVersion: 1,
  seed: 0x5eed,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }, { character: characterId('curomo'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
});

/** A session whose peer never answers, so the sim never steps and every stamped tick stays readable. */
function alone(arcade = true): LockstepSession {
  const transport: Transport = { send: () => undefined, receive: () => undefined };
  return new LockstepSession({ world: createMatch(setup(arcade)), side: 0, transport, adaptive: false, inputDelay: 2, maxInputDelay: 6 });
}

const stamped = (s: LockstepSession): Command[] => [...s.captureSnapshot().local];

const TAGS = Cmd.swap1 | Cmd.swap2;

describe('LockstepSession.raiseInputDelay: the ticks it adds', () => {
  it('repeat what is held, several raises in a row, but never a tag (Arcade keeps Cleanse and the elemental)', () => {
    const s = alone();
    const held = Cmd.guard | Cmd.right | Cmd.primary | Cmd.secondary | Cmd.cleanse | Cmd.elemental | Cmd.trap | Cmd.super;
    s.update(held | TAGS);
    s.raiseInputDelay(3);
    s.raiseInputDelay(5);
    expect(stamped(s)).toEqual([0, 0, held | TAGS, held, held, held]);
  });

  it('never repeat any of the four Classic swaps', () => {
    const s = alone(false);
    const held = Cmd.primary | Cmd.capture | Cmd.left;
    s.update(held | TAGS | Cmd.swap3 | Cmd.swap4);
    s.raiseInputDelay(3);
    expect(stamped(s)[3]).toBe(held);
  });

  it('leave out what was let go during the stall, and what was only pressed during it', () => {
    const s = alone();
    s.update(Cmd.guard | Cmd.right);
    expect(s.update(Cmd.right | Cmd.primary).inputAccepted).toBe(false);
    s.raiseInputDelay(3);
    expect(stamped(s)).toEqual([0, 0, Cmd.guard | Cmd.right, Cmd.right]);
  });

  it('do not press again what an earlier added tick had already let go', () => {
    const s = alone();
    s.update(Cmd.guard);
    s.update(0);
    s.raiseInputDelay(3);
    s.update(Cmd.guard);
    s.raiseInputDelay(4);
    expect(stamped(s)).toEqual([0, 0, Cmd.guard, 0, 0]);
  });

  it('are empty before the first command', () => {
    const s = alone();
    s.raiseInputDelay(4);
    expect(stamped(s)).toEqual([0, 0, 0, 0]);
  });
});

/** Two ends of a link that delivers in order, on the reader's next update. */
function link(): readonly [Transport, Transport] {
  const toA: Uint8Array[] = [];
  const toB: Uint8Array[] = [];
  return [
    { send: (p) => void toB.push(p.slice()), receive: () => toA.shift() },
    { send: (p) => void toA.push(p.slice()), receive: () => toB.shift() },
  ];
}

const LIMIT = 260;

describe.each([['lockstep', 0], ['rollback', 8]] as const)('two peers, %s', (_name, rollbackWindow) => {
  const peers = (extra: Partial<LockstepOptions>) => {
    const ends = link();
    return ([0, 1] as const).map((side) => {
      const world = createMatch(setup(true));
      const session = new LockstepSession({ world, side, transport: ends[side], inputDelay: 3, maxInputDelay: 6, tickLimit: LIMIT, rollbackWindow, ...extra });
      return { world, session };
    }) as [{ world: ReturnType<typeof createMatch>; session: LockstepSession }, { world: ReturnType<typeof createMatch>; session: LockstepSession }];
  };

  const finish = (host: LockstepSession, guest: LockstepSession, cmd: Command): void => {
    for (let i = 0; i < 2 * LIMIT && !(host.status === 'ended' && guest.status === 'ended'); i++) {
      host.update(cmd);
      guest.update(0);
    }
  };

  const agree = ([host, guest]: ReturnType<typeof peers>): void => {
    expect([host.session.status, guest.session.status]).toEqual(['ended', 'ended']);
    expect(guest.session.commandLog()).toEqual(host.session.commandLog());
    expect(guest.session.checkpoints()).toEqual(host.session.checkpoints());
    expect(hash(guest.world.state)).toBe(hash(host.world.state));
  };

  it('a Guard held through adaptive raises is never released, and both agree', () => {
    const pair = peers({});
    const [{ session: host }, { session: guest }] = pair;
    for (let i = 0; i < 100; i++) {
      host.update(Cmd.guard);
      guest.update(0);
    }
    for (let i = 0; i < 40; i++) host.update(Cmd.guard); // the peer goes quiet
    finish(host, guest, Cmd.guard);
    expect(host.inputDelay).toBeGreaterThan(3);
    expect(host.commandLog()[0].slice(3).filter((c) => c !== Cmd.guard)).toEqual([]);
    agree(pair);
  });

  it('a tag stamped just before a raise reaches the sim once, and both agree', () => {
    const pair = peers({ adaptive: false });
    const [{ session: host }, { session: guest }] = pair;
    for (let i = 0; i < 100; i++) {
      host.update(Cmd.guard);
      guest.update(0);
    }
    expect(host.update(Cmd.guard | Cmd.swap1).inputAccepted).toBe(true);
    host.raiseInputDelay(5);
    guest.update(0);
    finish(host, guest, Cmd.guard);
    const log = host.commandLog()[0];
    expect(log.filter((c) => (c & Cmd.swap1) !== 0)).toHaveLength(1);
    expect(log.slice(3).filter((c) => (c & Cmd.guard) === 0)).toEqual([]);
    agree(pair);
  });
});
