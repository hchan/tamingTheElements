import { describe, expect, it } from 'vitest';
import { characterId, Cmd, createMatch, hash, parseReplayChecked, playReplay, ReplayRecorder, SIM_VERSION, SimEventKind, step, type Command, type ReplayFile, type SimEvent } from '@core/index';
import { arcadeSetup } from './arcade-setup';
import { KeyboardAgent } from '../input/keyboard-agent';
import { PlaytestRecorder } from '../replay/playtest-recorder';
import { FakeRelay } from '../../testing/net/fake-relay';
import { createFakePair } from '../../testing/net/fake-transport';
import { BAD_NET, negotiatedSetup, playOnline, replayLog } from './online-new-moves-kit';

const clock = { ms: 0 };
const setups = negotiatedSetup(new FakeRelay(clock, 3), clock);
const [host, join] = playOnline(setups, createFakePair(11, BAD_NET));
const log = host.session.commandLog();
const truth = replayLog(setups.direct, log);

/** Events by stable identity minus `seq`, without the movement kinds that prediction may legitimately show (a key let go). */
const tally = (events: readonly SimEvent[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const e of events) {
    if (e.kind === SimEventKind.moved || e.kind === SimEventKind.blocked) continue;
    const key = `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}`;
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
};

/** `[tick, kind, event fields]`: the Orbs spells and partner moves the scripted keys ask for. */
const MOVES = [
  [260, SimEventKind.cleanse, { team: 0 }],
  [260, SimEventKind.elementalCast, { team: 1, element: 3 }], // Stoneskin
  [600, SimEventKind.elementalCast, { team: 0, element: 1 }], // Ember
  [1100, SimEventKind.elementalCast, { team: 1, element: 2 }], // Freeze
  [1200, SimEventKind.elementalCast, { team: 0, element: 4 }], // Gale
  [1610, SimEventKind.otPulse, { heal: 1 }], // bench heal
  [1900, SimEventKind.cleanse, { team: 0, target: 0 }], // partner Cleanse
  [2200, SimEventKind.cleanse, { team: 1, target: 4 }], // partner Cleanse
  [2700, SimEventKind.elementalCast, { team: 1, element: 3 }],
  [3000, SimEventKind.elementalCast, { team: 0, element: 2 }],
  [3150, SimEventKind.cleanse, { team: 1 }],
] as const;

describe('Online: the new fight moves between two peers on a bad link', () => {
  it('both peers negotiate the same rules: Orbs on, partner assist off', () => {
    expect(setups.host).toEqual(setups.join);
    expect(setups.host).toEqual(setups.direct);
    expect(setups.host.flags.withMagic).toBe(true);
    expect(setups.host.flags.yAssist).toBe(false);
  });

  it('rolls back, stays in step and ends with the same state', () => {
    for (const p of [host, join]) {
      expect(p.session.status).toBe('ended');
      expect(p.session.desync).toBeUndefined();
      expect(p.session.stats.rollbacks).toBeGreaterThan(10);
    }
    expect(host.session.checkpoints().length).toBeGreaterThan(10);
    expect(join.session.checkpoints()).toEqual(host.session.checkpoints());
    expect(join.session.commandLog()).toEqual(log);
    expect([hash(host.world.state), hash(join.world.state)]).toEqual([truth.hash, truth.hash]);
  });

  it('every Orbs spell, partner move, guard feint and cast cancel happens', () => {
    for (const [tick, kind, fields] of MOVES) {
      expect(truth.events, `tick ${String(tick)} kind ${String(kind)}`).toContainEqual(expect.objectContaining({ tick, kind, ...fields }));
    }
    expect(truth.feints).toEqual([[87], []]);
    expect(truth.cancels).toEqual([[423], [203]]);
  });

  it('the new command bits cross the packets into both command logs', () => {
    const has = (side: 0 | 1, tick: number, bits: number): boolean => ((join.session.commandLog()[side][tick] ?? 0) & bits) === bits;
    expect(has(0, 87, Cmd.guard)).toBe(true);
    expect(has(0, 260, Cmd.cleanse)).toBe(true);
    expect(has(0, 600, Cmd.elemental)).toBe(true);
    expect(has(0, 1900, Cmd.down | Cmd.cleanse)).toBe(true);
    expect(has(1, 1610, Cmd.down | Cmd.elemental)).toBe(true);
  });

  it('the assist key does nothing: Online offers no assist', () => {
    expect(log.flat().some((c) => (c & Cmd.assist) !== 0)).toBe(false);
    expect(truth.events.some((e) => e.kind === SimEventKind.assistCalled)).toBe(false);
  });

  it.each([['host', host], ['joiner', join]] as const)('the %s presents every event once, neither twice nor not at all', (_name, peer) => {
    expect(tally(peer.shown)).toEqual(tally(truth.events));
  });

  it.each([['host', host], ['joiner', join]] as const)('the %s plays each cast sound once', (_name, peer) => {
    expect(truth.casts.length).toBeGreaterThan(0);
    expect([...peer.casts].sort()).toEqual([...truth.casts].sort());
  });
});

/** What the replay viewer does with a saved file: parse it, check it, re-simulate it on this version. */
const roundTrip = (file: ReplayFile): ReturnType<typeof playReplay> => {
  const checked = parseReplayChecked(JSON.stringify(file));
  if (!checked.ok) throw new Error(checked.message);
  return playReplay(checked.value, SIM_VERSION);
};

describe('replays with the new fight moves', () => {
  it('the Online match, recorded from its command log, replays to the same final state; an older version is refused', () => {
    const world = createMatch(setups.host);
    const recorder = new ReplayRecorder(setups.host);
    for (let t = 0; t < log[0].length; t++) {
      const cmds: [Command, Command] = [log[0][t] ?? 0, log[1][t] ?? 0];
      recorder.record(world, cmds);
      step(world, cmds);
    }
    const file = recorder.finish(world);
    expect(roundTrip(file)).toEqual({ ok: true, finalHash: hash(host.world.state) });
    expect(() => playReplay({ ...file, header: { ...file.header, simVersion: SIM_VERSION - 1 } }, SIM_VERSION)).toThrow('simVersion');
  });

  it('a team fight against the computer records the partner assist and replays it', () => {
    const setup = arcadeSetup({ player: characterId('curomo'), partner: characterId('sindarosa'), enemy: characterId('rokcore'), level: 'normal' }, 5);
    expect(setup.flags.yAssist).toBe(true);
    const world = createMatch(setup);
    const recorder = new PlaytestRecorder(setup);
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, assist: true });
    const events: SimEvent[] = [];
    const view = {} as Parameters<KeyboardAgent['observe']>[0];
    for (let t = 0; t < 600; t++) {
      if (t === 200) agent.handle({ type: 'down', code: 'KeyG', shiftKey: false, ctrlKey: false, repeat: false });
      if (t === 204) agent.handle({ type: 'up', code: 'KeyG', shiftKey: false, ctrlKey: false, repeat: false });
      const cmds: [Command, Command] = [agent.observe(view), 0];
      recorder.record(world, cmds);
      events.push(...step(world, cmds));
    }
    expect(events.some((e) => e.kind === SimEventKind.assistCalled)).toBe(true);
    const file = recorder.finish();
    if (!file) throw new Error('nothing was recorded');
    expect(roundTrip(file)).toEqual({ ok: true, finalHash: hash(world.state) });
  });
});
