import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  RandomBot,
  SIM_VERSION,
  SimEventKind,
  characterId,
  collectCommands,
  createMatch,
  playReplay,
  setupFromHeader,
  step,
  validateReplay,
  type Agent,
} from '@core/index';
import { createReplayStore, MAX_REPLAYS, type ReplayStore } from '../platform/storage/replay-store';
import type { ArenaLaunch } from '../scenes/launch';
import type { ArcadePick } from './arcade-pick';
import { arcadeBot, arcadeLaunch, type ArcadeResult } from './arcade-setup';

const sinda = characterId('sindarosa');
const pax = characterId('pax');
const fiara = characterId('fiara');
const echo = characterId('echo');
const treenoc = characterId('treenoc');
const rokcore = characterId('rokcore');

const solo: ArcadePick = { player: sinda, enemy: pax, level: 'hard' };
const kinds: readonly (readonly [string, ArcadePick])[] = [
  ['1v1', solo],
  ['2v2', { ...solo, partner: fiara }],
  ['3v3', { ...solo, partner: fiara, partner2: echo }],
  ['two players', { ...solo, local: true }],
  ['two players, 3v3', { ...solo, local: true, partner: fiara, partner2: echo, enemyBench: [treenoc, rokcore] }],
  ['a handicap', { ...solo, handicap: 'enemy-up' }],
];

/** Plays a whole fight as the Arena does, up to the deciding tick (`onDecided`); `onEnd` is left to the caller. */
function decide(pick: ArcadePick, seed: number, replays: Pick<ReplayStore, 'add'>, cheats = false) {
  const results: ArcadeResult[] = [];
  const launch: ArenaLaunch = arcadeLaunch(pick, seed, { record: true, cheats, replays, onResult: (r) => { results.push(r); } });
  const world = createMatch(launch.setup);
  const agents: [Agent, Agent] = [new RandomBot('p1'), launch.enemy ?? arcadeBot(launch.setup, 1)];
  let winner: number | undefined;
  for (let t = 0; t < 30_000 && winner === undefined; t++) {
    const c = collectCommands(world, agents);
    launch.recorder?.record(world, c);
    winner = step(world, c).find((e) => e.kind === SimEventKind.matchEnded)?.['winner'];
  }
  if (winner === undefined) throw new Error('the fight never ended');
  const end = { winner, activeSlot: 0, capturedIndices: [] };
  launch.onDecided?.(end);
  return { launch, end, results };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('a finished Versus fight is listed in the replay viewer', () => {
  // The screen withdraws the join offer here, before the banner ends.
  it('tells the screen the fight is decided, before any result', () => {
    let told = 0;
    const launch = arcadeLaunch(solo, 5, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, onDecided: () => { told++; } });
    launch.onDecided?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
    expect(told).toBe(1);
  });

  // The page can be left or reloaded during the K.O. banner, so `onEnd` (and the results screen) may never come.
  it.each(kinds)('%s: saved when decided, complete, and it plays to its end', async (_name, pick) => {
    const store = createReplayStore(() => 1);
    const { launch } = decide(pick, 5, store);
    const [entry, ...more] = await store.list();
    expect(more).toEqual([]);
    const replay = entry?.replay;
    if (!replay) throw new Error('no replay listed');
    // The viewer's own gate, then its playback with every checkpoint hash.
    expect(validateReplay(replay)).toMatchObject({ ok: true });
    expect(playReplay(replay, SIM_VERSION)).toMatchObject({ ok: true });
    expect(setupFromHeader(replay.header)).toEqual(launch.setup);
  });

  it('keeps nothing and offers nothing with Cheats on: the viewer would refuse it', async () => {
    const store = createReplayStore(() => 1);
    const { launch, end, results } = decide(solo, 5, store, true);
    launch.onEnd?.(end);
    expect(launch.recorder).toBeUndefined();
    expect(await store.list()).toEqual([]);
    expect(results[0]).toBeDefined();
    expect(results[0]?.replay).toBeUndefined();
  });

  it('is saved once, and the results get that same replay', async () => {
    const store = createReplayStore(() => 1);
    const { launch, end, results } = decide(solo, 5, store);
    launch.onEnd?.(end);
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(results[0]?.replay).toEqual(list[0]?.replay);
  });

  it('keeps each rematch as its own fight, newest first, up to the cap', async () => {
    const store = createReplayStore(() => 1);
    const seeds = Array.from({ length: MAX_REPLAYS + 1 }, (_, k) => k + 1);
    for (const seed of seeds) {
      const { launch, end } = decide(solo, seed, store);
      launch.onEnd?.(end);
    }
    const listed = (await store.list()).map((e) => e.replay.header.seed);
    expect(listed).toEqual(seeds.slice(-MAX_REPLAYS).reverse());
  });
});
