import { describe, expect, it } from 'vitest';
import { characterId, createMatch, DEFAULT_SIM_FLAGS, FramePacer, LockstepSession, TEAM_STRIDE, TeamField, type MatchSetup, type SimWorld } from '@core/index';
import { createFakePair } from '../../testing/net/fake-transport';
import { KeyboardAgent } from '../input/keyboard-agent';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';

/** Real sessions, real keyboard agent: a Tag press must reach the sim whichever update it falls on. */

const team = [{ character: characterId('lavax'), xp: 20 }, { character: characterId('pax'), xp: 20 }];
const SETUP: MatchSetup = { simVersion: 1, seed: 0x5eed, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: team, p2: team };

function pair() {
  const worlds = [createMatch(SETUP), createMatch(SETUP)] as const;
  const net = createFakePair(7, { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
  const pages = ([0, 1] as const).map((side) => {
    const world: SimWorld = worlds[side];
    const session = new LockstepSession({ world, side, transport: side === 0 ? net.a : net.b, adaptive: false, inputDelay: 4 });
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, clock: () => session.simTick });
    const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: undefined, launch: undefined, pause: () => undefined };
    return { world, session, agent, step: () => stepOnline(deps) };
  });
  const [host, guest] = pages as [(typeof pages)[number], (typeof pages)[number]];
  const both = (rounds: number): void => {
    for (let i = 0; i < rounds; i++) { net.advance(); host.step(); guest.step(); }
  };
  return { net, host, guest, both };
}

const key = (agent: KeyboardAgent, type: 'down' | 'up'): void => {
  agent.handle({ type, code: 'Digit9', shiftKey: false, ctrlKey: false, repeat: false });
};

const cooldown = (w: SimWorld): number => w.state.teams[TEAM_STRIDE + TeamField.swapCooldownUntil] ?? 0;

describe('stepOnline: a Tag press around a lockstep stall', () => {
  it('reaches both sims while the match runs smoothly', () => {
    const m = pair();
    m.both(20);
    key(m.guest.agent, 'down');
    m.both(1);
    key(m.guest.agent, 'up');
    m.both(60);
    expect(cooldown(m.host.world), 'the host sim saw the tag').toBeGreaterThan(0);
  });

  it('reaches both sims when it falls on the update after a stall', () => {
    const m = pair();
    m.both(20);
    // The guest runs on alone until it stalls: its command for the stalled tick is already stamped.
    for (let i = 0; i < 20; i++) m.guest.step();
    const stalledAt = m.guest.session.simTick;
    m.guest.step();
    expect(m.guest.session.simTick, 'the guest is stalled').toBe(stalledAt);
    for (let i = 0; i < 5; i++) { m.net.advance(); m.host.step(); }
    m.net.advance();
    m.net.advance();
    key(m.guest.agent, 'down');
    m.guest.step();
    key(m.guest.agent, 'up');
    m.both(60);
    expect(cooldown(m.host.world), 'the host sim saw the tag').toBeGreaterThan(0);
    expect(cooldown(m.guest.world), 'the guest sim saw the tag').toBeGreaterThan(0);
  });
});
