// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Cmd, SimEventKind, World, characterId, hash, inputMaskFor, setupFromHeader, type Agent, type Command, type SimEvent, type SimWorld } from '@core/index';
import { parseReplayChecked, serializeReplay } from '@core/lazy-index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

/** The "hold your frame" question the Arena's sparks, flashes and rings ask on every drawn frame. */
const effects = vi.hoisted(() => ({ held: undefined as (() => boolean) | undefined }));
vi.mock('../fx/event-fx', async (original) => {
  const real = await original<typeof import('../fx/event-fx')>();
  const createPhaserFxSink: typeof real.createPhaserFxSink = (...args) => {
    effects.held = args[3];
    return real.createPhaserFxSink(...args);
  };
  return { ...real, createPhaserFxSink };
});

import { ARCADE_RACES, type ArcadePick } from '../app/arcade-pick';
import { arcadeBot, arcadeLaunch, type ArcadeResult } from '../app/arcade-setup';
import { decodeShareText, encodeShareText } from '../app/replay-share';
import { roundState } from '../hud/round-view';
import { createReplayStore } from '../platform/storage/replay-store';
import { Arena } from './Arena';
import { fakePhaser } from './fake-arena-phaser-testkit';
import type { ArenaLaunch, PlaybackControls, PlaybackStatus } from './launch';

interface Inner {
  world: SimWorld;
  agents: Agent[];
  pipeline: { consume: (e: readonly SimEvent[], o: unknown) => void };
  advance: (c: readonly [undefined, undefined]) => void;
}

const EVERY = 25;
const tickOf = (w: SimWorld): number => w.state.world[World.tick] ?? 0;

/** The real Arena scene under the fake Phaser, noting the state hash and every event it passes on. */
async function mount(launch: ArenaLaunch) {
  const fake = fakePhaser();
  const arena = new Arena();
  Object.assign(arena, fake.world);
  arena.init(launch);
  arena.create();
  await vi.dynamicImportSettled();
  const inner = arena as unknown as Inner;
  const seen: Partial<Record<number, number>> = {};
  const ends: string[] = [];
  const hashes: number[] = [];
  /** What the round banner and the result card said as each round and the match ended. */
  const verdicts: string[] = [];
  const consume = inner.pipeline.consume.bind(inner.pipeline);
  inner.pipeline.consume = (events, opts) => {
    // Right after the tick's step, live or replayed, whichever call drove it (the loop below or a drawn frame).
    if (tickOf(inner.world) % EVERY === 0) hashes.push(hash(inner.world.state));
    for (const e of events) {
      seen[e.kind] = (seen[e.kind] ?? 0) + 1;
      if (e.kind === SimEventKind.matchEnded || e.kind === SimEventKind.roundEnded) ends.push(JSON.stringify(e));
    }
    consume(events, opts);
    if (!events.some((e) => e.kind === SimEventKind.matchEnded || e.kind === SimEventKind.roundEnded)) return;
    const said = roundState(fake.hudScene as unknown as Parameters<typeof roundState>[0]);
    if (said) verdicts.push(`${said.main} | ${said.sub} | ${said.result.title}`);
  };
  const trace = () => ({ hashes, ends, seen, final: hash(inner.world.state), ticks: tickOf(inner.world) });
  return { arena, inner, seen, verdicts, trace, shutdown: () => { fake.events.emit('shutdown'); } };
}

/** A player at the keyboard: the scripted AI plus a seeded mash of the Super, assist, tag and option buttons. */
function masher(bot: Agent, seed: number, mask: number, every: number): Agent {
  let s = (seed * 2654435761) >>> 0;
  const next = (n: number): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s >>> 8) % n;
  };
  const buttons: Command[] = [Cmd.swap1, Cmd.swap2, Cmd.super, Cmd.super, Cmd.assist, Cmd.assist, Cmd.dash, Cmd.guard, Cmd.trap, Cmd.weather, Cmd.charge, Cmd.run, Cmd.elemental, Cmd.cleanse, Cmd.elemental | Cmd.down, Cmd.primary, Cmd.secondary];
  let held = 0;
  let left = 0;
  return {
    id: bot.id,
    observe: (view, tick) => {
      if (left-- <= 0) {
        held = next(every) === 0 ? (buttons[next(buttons.length)] ?? 0) : 0;
        left = 2 + next(6);
      }
      return (bot.observe(view, tick) | held) & mask;
    },
    save: () => bot.save(),
    load: (state) => { bot.load(state); },
  };
}

/** One Versus fight as the screen launches it, with a replay store of its own; `idle` players only take a step now and then. */
async function startLive(pick: ArcadePick, seed: number, name: string, players: 'mash' | 'idle') {
  const store = createReplayStore(() => 1, 5, name);
  const results: ArcadeResult[] = [];
  const launch = arcadeLaunch(pick, seed, { record: true, replays: store, onResult: (r) => { results.push(r); } });
  const m = await mount(launch);
  const mask = inputMaskFor(launch.setup.flags);
  const stroll = (bit: number): Agent => ({ id: 'idle', observe: (_v, tick) => (tick % 97 < 6 ? bit : 0), save: () => null, load: () => undefined });
  m.inner.agents = players === 'idle'
    ? [stroll(Cmd.up), stroll(Cmd.down)]
    : [masher(arcadeBot(launch.setup, 0, 2), seed, mask, 4), launch.enemy ?? masher(arcadeBot(launch.setup, 1, 1), seed + 7, mask, 5)];
  /** Ticks until the match ends or `limit` ticks have been asked for. */
  const run = (limit: number): void => {
    for (let i = 0; i < limit && !m.seen[SimEventKind.matchEnded]; i++) {
      m.inner.advance([undefined, undefined]);
      if (i % 250 === 0) m.arena.update();
    }
  };
  /** Plays the match out without the 1.6 s pause before the results open (other timers, such as storage guards, keep their time). */
  const finish = (): void => {
    const set = globalThis.setTimeout;
    const atOnce = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => set(fn, ms === 1600 ? 0 : ms)) as unknown as typeof setTimeout);
    run(80_000);
    atOnce.mockRestore();
  };
  return { ...m, run, finish, results, store, launch };
}

/** The saved entry goes out as share text and back in through the viewer's checks, then plays in a second Arena. */
async function playBack(store: ReturnType<typeof createReplayStore>) {
  await vi.waitFor(async () => { expect((await store.list()).length).toBe(1); }, { timeout: 240_000 });
  const [entry] = await store.list();
  if (!entry) throw new Error('nothing saved');
  const decoded = decodeShareText(encodeShareText(serializeReplay(entry.replay)));
  if (!decoded.ok) throw new Error(decoded.message);
  const checked = parseReplayChecked(decoded.json);
  if (!checked.ok) throw new Error(checked.message);
  const replay = checked.value;
  let controls: PlaybackControls | undefined;
  let status: PlaybackStatus | undefined;
  const m = await mount({ setup: setupFromHeader(replay.header), playback: { replay, onStatus: (s) => { status = s; }, attach: (c) => { controls = c; } } });
  for (let i = 0; i < replay.header.tickCount; i++) controls?.step();
  m.arena.update();
  const trace = m.trace();
  m.shutdown();
  return { trace, status, verdicts: m.verdicts };
}

const hero = (n: number) => characterId(ARCADE_RACES[n % ARCADE_RACES.length] as string);
/** Sides of `size` heroes from the released list, starting at `from`. */
const teams = (size: 2 | 3, from: number): Pick<ArcadePick, 'player' | 'partner' | 'partner2' | 'enemy' | 'enemyBench'> => ({
  player: hero(from),
  partner: hero(from + 1),
  ...(size > 2 ? { partner2: hero(from + 2) } : {}),
  enemy: hero(from + size),
  enemyBench: Array.from({ length: size - 1 }, (_, i) => hero(from + size + 1 + i)),
});

const CASES = [
  {
    name: '3v3 against the computer with Supers, assists, tags and gems',
    pick: { ...teams(3, 6), level: 'normal', handicap: 'enemy-up', assist: [2, 0, 1] } satisfies ArcadePick,
    seed: 0xfffffff1,
    players: 'mash',
    happens: [SimEventKind.superStarted, SimEventKind.tagIn, SimEventKind.assistCalled, SimEventKind.gemTaken],
  },
  {
    name: '2v2 between two players, ended by the clock',
    pick: { ...teams(2, 22), level: 'normal', local: true } satisfies ArcadePick,
    seed: 99,
    players: 'idle',
    happens: [SimEventKind.timeOver],
  },
] as const;

describe('a saved replay plays the fight that was played', () => {
  it.each(CASES)('$name', async (c) => {
    const live = await startLive(c.pick, c.seed, `as-played ${c.name}`, c.players);
    live.finish();
    await vi.waitFor(() => { expect(live.results).toHaveLength(1); }, { timeout: 240_000, interval: 50 });
    const played = live.trace();
    live.shutdown();
    for (const kind of c.happens) expect(played.seen[kind], `event kind ${String(kind)} happened`).toBeGreaterThan(0);
    const back = await playBack(live.store);
    expect(back.status?.state).toBe('ok');
    expect(back.trace).toEqual(played);
  }, 240_000);

  it('saves no replay for a 3v3 given up from the pause menu', async () => {
    const live = await startLive({ ...teams(3, 0), level: 'easy' }, 11, 'as-played give up', 'mash');
    live.run(600);
    live.launch.onConcede?.(0);
    live.shutdown();
    expect(live.results.map((r) => [r.outcome, r.replay])).toEqual([['lose', undefined]]);
    expect(await live.store.list()).toEqual([]);
  }, 240_000);
});

describe('the verdicts of a watched replay', () => {
  // Player 1 only steps now and then, so the other side wins every round.
  it.each([
    { name: 'a fight against the computer says "you" live and names the player in the replay', local: false, round: 'YOU LOSE ROUND 1', match: 'DEFEAT' },
    { name: 'a fight between two players names the player both live and in the replay', local: true, round: 'PLAYER 2 WINS ROUND 1', match: 'PLAYER 2 WINS' },
  ])('$name', async (c) => {
    const live = await startLive({ ...teams(2, 6), level: 'normal', ...(c.local ? { local: true as const } : {}) }, 7, `verdicts ${String(c.local)}`, 'idle');
    live.inner.agents = [live.inner.agents[0] as Agent, arcadeBot(live.launch.setup, 1, 2)];
    live.finish();
    await vi.waitFor(() => { expect(live.results).toHaveLength(1); }, { timeout: 240_000, interval: 50 });
    live.shutdown();
    expect(live.verdicts[0]).toContain(c.round);
    expect(live.verdicts.at(-1)).toContain(c.match);
    const back = await playBack(live.store);
    expect(back.verdicts[0]).toContain('PLAYER 2 WINS ROUND 1 | PLAYER 2 WINS');
    expect(back.verdicts.at(-1)).toMatch(/^PLAYER 2 WINS \| .* \| PLAYER 2 WINS$/);
    expect(back.verdicts.join('\n')).not.toMatch(/\bYOU\b|VICTORY|DEFEAT/);
  }, 240_000);
});

describe('stepping through a watched replay', () => {
  it('ages the effects and damage numbers for one drawn frame per step, so they do not pile up', async () => {
    const live = await startLive({ ...teams(2, 6), level: 'normal' }, 7, 'stepping', 'idle');
    live.inner.agents = [live.inner.agents[0] as Agent, arcadeBot(live.launch.setup, 1, 2)];
    live.finish();
    await vi.waitFor(async () => { expect((await live.store.list()).length).toBe(1); }, { timeout: 60_000 });
    live.shutdown();
    const replay = (await live.store.list())[0]?.replay;
    if (!replay) throw new Error('nothing saved');
    let controls: PlaybackControls | undefined;
    const m = await mount({ setup: setupFromHeader(replay.header), playback: { replay, onStatus: () => undefined, attach: (c) => { controls = c; } } });
    const hud = (m.arena as unknown as { arcadeHud: { update: (dt: number, ...rest: unknown[]) => void } }).arcadeHud;
    const aged = vi.spyOn(hud, 'update');
    controls?.setPaused(true);
    m.arena.update();
    expect([effects.held?.(), aged.mock.lastCall?.[0]]).toEqual([true, 0]);
    controls?.step();
    expect(effects.held?.(), 'the frame that follows the step').toBe(false);
    m.arena.update();
    expect(aged.mock.lastCall?.[0]).toBeGreaterThan(0);
    // Still paused: the frames after that one hold again.
    expect(effects.held?.()).toBe(true);
    m.arena.update();
    expect(aged.mock.lastCall?.[0]).toBe(0);
    m.shutdown();
  }, 240_000);
});
