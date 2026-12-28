import { describe, expect, it, vi } from 'vitest';
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
import { RoundPhase, SimEventKind, TICK_MS, characterId, createMatch, createRenderView, step } from '@core/index';
import type { ArcadePick } from './arcade-pick';
import { arcadeLaunch, type ArcadeResult } from './arcade-setup';

/** When the computer may give up, on a real match: only in a fight it cannot afford to lose. */
const solo: ArcadePick = { player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' };
const trio: ArcadePick = { ...solo, partner: characterId('fiara'), partner2: characterId('curomo'), enemy: characterId('lavax') };

type Listener = (t: number, d: number) => void;
const PLAYER = 0;
const COMPUTER = 1;
const seconds = (s: number): number => (s * 1000) / TICK_MS;

/** A Versus match against the computer with both sides idle, its concede watch fed one frame per sim tick. */
function match(pick: ArcadePick) {
  const results: ArcadeResult[] = [];
  const frames = new Set<Listener>();
  const launch = arcadeLaunch(pick, 1, { record: false, replays: { add: () => Promise.resolve() }, onResult: (r) => results.push(r), aiConcede: true });
  const world = createMatch(launch.setup);
  const view = createRenderView(world);
  const events = { on: (_e: string, f: Listener) => frames.add(f), off: (_e: string, f: Listener) => frames.delete(f), once: () => undefined };
  launch.arcadeView?.({ events } as never, view, () => 0);
  const tick = (): number[] => {
    const kinds = step(world, [0, 0]).map((e) => e.kind);
    for (const f of [...frames]) f(0, TICK_MS);
    return kinds;
  };
  const toFight = (round: number): void => {
    for (let i = 0; i < 5000; i++) {
      const a = view.arcade();
      if (a?.round === round && a.phase === RoundPhase.fight) return;
      tick();
    }
    throw new Error(`round ${String(round)} never started`);
  };
  const setLife = (team: number, share: number): void => {
    view.forEachCharacter((c) => { if (c.team === team) world.state.hp[c.id] = Math.floor(c.maxHp * share); });
  };
  const knockOut = (team: number): void => { setLife(team, 0); tick(); };
  /** The computer is nearly gone but standing, Player 1 untouched, for `n` seconds. */
  const holdHopeless = (n: number): void => {
    for (let i = 0; i < seconds(n); i++) {
      setLife(COMPUTER, 0.05);
      tick();
    }
  };
  const giveUp = (): void => { launch.onConcede?.(); };
  return { view, results, tick, toFight, knockOut, holdHopeless, giveUp };
}

describe.each<[string, ArcadePick]>([['1v1', solo], ['3v3', trio]])('the computer giving up, %s', (_size, pick) => {
  it('does not give up while it is one round up: losing that round would not lose it the match', () => {
    const m = match(pick);
    m.toFight(1);
    m.knockOut(PLAYER);
    m.toFight(2);
    expect(m.view.arcade()?.roundsWon).toEqual([0, 1]);
    m.holdHopeless(10);
    expect(m.results).toEqual([]);
  });

  it('does not give up after being knocked out: the match ends itself, with its rounds and knockout', () => {
    const m = match(pick);
    m.toFight(1);
    m.knockOut(COMPUTER);
    m.toFight(2);
    m.holdHopeless(5);
    m.knockOut(COMPUTER);
    let ended = false;
    for (let i = 0; i < 1000 && !ended; i++) ended = m.tick().includes(SimEventKind.matchEnded);
    expect(ended).toBe(true);
    expect(m.results).toEqual([]);
  });

  it('still gives up a hopeless round when Player 1 needs only that one', () => {
    const m = match(pick);
    m.toFight(1);
    m.knockOut(COMPUTER);
    m.toFight(2);
    m.holdHopeless(10);
    expect(m.results).toHaveLength(1);
    expect(m.results[0]?.outcome).toBe('win');
  });

  it('lists every hero of a team fight whichever side gave up, as after any other ending', () => {
    const size = pick.partner2 ? 6 : 0;
    const computer = match(pick);
    computer.toFight(1);
    computer.knockOut(COMPUTER);
    computer.toFight(2);
    computer.holdHopeless(10);
    const player = match(pick);
    player.toFight(1);
    player.giveUp();
    expect(computer.results[0]?.heroes?.length ?? 0).toBe(size);
    expect(player.results[0]?.heroes?.length ?? 0).toBe(size);
    if (size) expect(computer.results[0]?.heroes?.filter((h) => h.team === COMPUTER).map((h) => h.pct)).toEqual([5, 5, 5]);
  });
});
