import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));
// The Arena's own view layers need a real scene; the launch data is what these tests drive.
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: vi.fn() }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: vi.fn() }));
vi.mock('../app/ai-concede', () => ({ mountAiConcede: vi.fn() }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: vi.fn() }));

import type { Board } from './Board';
import { contestFor, make } from './board-scene-testkit';
import type { ArenaLaunch } from './launch';
import { loadBoardRun, newBoardRun, playMove, type BoardRun } from '../app/board-run';
import { AI_BEAT_MS } from '../app/board-ai-turn';
import { mountAiConcede } from '../app/ai-concede';
import type { BoardFrameModel } from '../app/board-frame';
import { legalMoves, type Move, type Piece } from '../../core';

describe('Board scene fight in the Arena', () => {
  class UsedArena {
    readonly key = 'Arena';
  }
  class UsedHud {
    readonly key = 'Hud';
  }
  /** A Board with its own default runner and a stand-in scene plugin, event emitter and clock. */
  function onArena(run: BoardRun) {
    localStorage.clear();
    document.body.replaceChildren(); // other tests leave their scenes' live regions behind
    const m = make();
    const subs = new Map<string, ((...a: unknown[]) => void)[]>();
    const events = {
      on: (ev: string, fn: (...a: unknown[]) => void) => { subs.set(ev, [...(subs.get(ev) ?? []), fn]); },
      once: (ev: string, fn: (...a: unknown[]) => void) => {
        const w = (...a: unknown[]): void => { events.off(ev, w); fn(...a); };
        events.on(ev, w);
      },
      off: (ev: string, fn: (...a: unknown[]) => void) => { subs.set(ev, (subs.get(ev) ?? []).filter((f) => f !== fn)); },
      emit: (ev: string, ...a: unknown[]) => { for (const fn of [...(subs.get(ev) ?? [])]) fn(...a); },
    };
    const plugin = {
      sleep: vi.fn(() => { events.emit('sleep'); }),
      wake: vi.fn(() => { events.emit('wake'); }),
      launch: vi.fn(),
      stop: vi.fn(),
      get: vi.fn((key: string) => (key === 'Arena' ? new UsedArena() : new UsedHud())),
      remove: vi.fn(),
      add: vi.fn(),
    };
    const delayedCall = vi.fn((_ms: number, fn: () => void) => { fn(); });
    Object.assign(m.scene, { events, scene: plugin, time: { delayedCall } });
    m.scene.fightRunner = m.defaultRunner;
    m.scene.create(run);
    const launched = async (n = 1): Promise<ArenaLaunch> => {
      await vi.waitFor(() => { expect(plugin.launch).toHaveBeenCalledTimes(n); });
      return plugin.launch.mock.calls[n - 1]?.[1] as ArenaLaunch;
    };
    return { ...m, run, events, plugin, delayedCall, launched };
  }
  const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
  const modelOf = (scene: Board): BoardFrameModel => (scene as unknown as { model: BoardFrameModel }).model;
  const named = (id: string): string => `${id.charAt(0).toUpperCase()}${id.slice(1)}`;
  const pieceIds = (run: BoardRun): number[] => run.state.pieces.map((p) => p.id);
  /** Feeds the Arena's view hook the health of the player (entity 0) and the computer (entity 1). */
  const seeHealth = (launch: ArenaLaunch, mine: number, theirs: number): void => {
    const view = { forEachCharacter: (fn: (c: { id: number; hp: number }) => void) => { fn({ id: 0, hp: mine }); fn({ id: 1, hp: theirs }); } };
    launch.arcadeView?.({ events: {}, audio: {} } as never, view as never, () => 0);
  };
  /** The player (side 0) confirms a contest. */
  function playerAttacks(m: ReturnType<typeof onArena>): { mine: Piece; theirs: Piece } {
    const { piece, targets } = contestFor(m.run);
    const target = targets[0] as Move;
    modelOf(m.scene).cursor = { x: target.x, y: target.y, selected: piece.id, targets };
    const theirs = m.run.state.pieces.find((p) => p.id === target.targetId) as Piece;
    m.press('Enter');
    m.scene.update(0);
    m.release('Enter');
    return { mine: piece, theirs };
  }
  /** Puts the player's weakened piece beside one of the computer's, so the computer contests it. */
  function offerContest(run: BoardRun): { mine: Piece; theirs: Piece } {
    const mine = run.state.pieces.find((p) => p.side === 0) as Piece;
    const theirs = run.state.pieces.find((p) => p.side === 1) as Piece;
    mine.x = theirs.x;
    mine.y = theirs.y - 1;
    mine.hp = 1;
    return { mine, theirs };
  }
  const cardOf = (addText: ReturnType<typeof make>['addText']): string =>
    addText.mock.calls.map((c) => String((c as unknown[])[2])).filter((t) => t.includes('Press any key')).at(-1) ?? '';

  it('sleeps under the Arena after the split flash, and the end of the match resolves the contest', async () => {
    const m = onArena(newBoardRun(1));
    const { mine } = playerAttacks(m);
    const launch = await m.launched();
    expect(m.delayedCall).toHaveBeenCalledWith(400, expect.any(Function));
    expect(m.plugin.launch).toHaveBeenCalledWith('Arena', launch);
    expect(m.plugin.sleep).toHaveBeenCalledTimes(1);
    expect(launch.setup.p1[0]?.character).toBe(mine.hero.id);
    expect(document.querySelectorAll('#liveRegion')).toHaveLength(0);
    expect(m.run.fights).toBe(0);
    seeHealth(launch, 33, 0);
    launch.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(m.plugin.stop.mock.calls).toEqual([['Arena'], ['Hud']]);
    expect(m.plugin.wake).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('#liveRegion')).toHaveLength(1);
    expect(m.run.fights).toBe(1);
    expect(cardOf(m.addText)).toContain(`${named(mine.hero.id)} has ${String(mine.hp)} health left`); // board health, not the Arena's 33
    m.scene.shutdown();
  });

  it('speaks the contest line at once, before the Board sleeps and its queue goes with it', async () => {
    const m = onArena(newBoardRun(1));
    m.delayedCall.mockImplementationOnce(() => undefined); // the flash is still running
    m.events.emit('board-line', 'A line just before the contest.'); // the announcer's gap is now open
    playerAttacks(m);
    await vi.waitFor(() => { expect(document.querySelector('#liveRegionAssertive')?.textContent).toContain(' attacks '); });
    m.scene.shutdown();
  });

  it('gives the next contest new Arena and Hud scenes: the used ones keep objects of the finished match', async () => {
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    const launch = await m.launched();
    expect(m.plugin.remove).not.toHaveBeenCalled();
    launch.onConcede?.();
    await flush();
    expect(m.plugin.remove.mock.calls).toEqual([['Arena'], ['Hud']]);
    expect(m.plugin.add.mock.calls).toEqual([['Arena', UsedArena], ['Hud', UsedHud]]);
    expect(m.run.fights).toBe(1);
    m.scene.shutdown();
  });

  it('keeps the player as Player 1 when defending and maps a player win back to the defender', async () => {
    const run = newBoardRun(1);
    playMove(run, legalMoves(run.state)[0] as Move);
    const m = onArena(run);
    const { mine, theirs } = offerContest(run);
    m.scene.update(0);
    m.scene.update(AI_BEAT_MS);
    const launch = await m.launched();
    expect(launch.setup.p1[0]?.character).toBe(mine.hero.id);
    expect(launch.setup.p2[0]?.character).toBe(theirs.hero.id);
    seeHealth(launch, 21, -4);
    launch.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(m.run.fights).toBe(1);
    expect(pieceIds(run)).toContain(mine.id);
    expect(pieceIds(run)).not.toContain(theirs.id);
    expect(cardOf(m.addText)).toContain(`${named(mine.hero.id)} has ${String(mine.hp)} health left`);
    m.scene.shutdown();
  });

  it.each([
    ['the attacker has more life left', 50, 40],
    ['both are level', 40, 40],
  ] as const)('gives a drawn match to the defender when %s', async (_, mineHp, theirsHp) => {
    const m = onArena(newBoardRun(1));
    const { mine, theirs } = playerAttacks(m);
    const launch = await m.launched();
    seeHealth(launch, mineHp, theirsHp);
    launch.onEnd?.({ winner: -1 } as never);
    await flush();
    expect(pieceIds(m.run)).not.toContain(mine.id);
    expect(pieceIds(m.run)).toContain(theirs.id);
    m.scene.shutdown();
  });

  it('counts Give up as a loss for the player, once, with no Restart to re-roll the contest', async () => {
    const m = onArena(newBoardRun(1));
    const { mine, theirs } = playerAttacks(m);
    const launch = await m.launched();
    expect(launch.onRestart).toBeUndefined();
    seeHealth(launch, 90, 10);
    launch.onConcede?.();
    launch.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(m.plugin.wake).toHaveBeenCalledTimes(1);
    expect(m.run.fights).toBe(1);
    expect(pieceIds(m.run)).not.toContain(mine.id);
    expect(cardOf(m.addText)).toContain(`has ${String(theirs.hp)} health left`);
    m.scene.shutdown();
  });

  it('says on the contest card and aloud that the computer gave up, and only then', async () => {
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    const launch = await m.launched();
    seeHealth(launch, 90, 5);
    // The watch itself is mocked here: run what it was given, as the real one does once it has seen enough.
    vi.mocked(mountAiConcede).mock.calls.at(-1)?.[2]();
    await flush();
    expect(cardOf(m.addText)).toContain('The computer gave up.');
    await vi.waitFor(() => { expect(document.querySelector('#liveRegion')?.textContent).toContain('The computer gave up.'); }, 3000);
    m.scene.shutdown();
    const other = onArena(newBoardRun(1));
    playerAttacks(other);
    const fought = await other.launched();
    seeHealth(fought, 33, 0);
    fought.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(cardOf(other.addText)).not.toContain('gave up');
    other.scene.shutdown();
  });

  it('says on the contest card and aloud that a drawn fight kept the square for the defender, and only then', async () => {
    const why = 'The fight was a draw, so the defender keeps the square.';
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    const launch = await m.launched();
    seeHealth(launch, 40, 40);
    launch.onEnd?.({ winner: -1 } as never);
    await flush();
    expect(cardOf(m.addText)).toContain(why);
    await vi.waitFor(() => { expect(document.querySelector('#liveRegion')?.textContent).toContain(why); }, 3000);
    m.scene.shutdown();
    const other = onArena(newBoardRun(1));
    playerAttacks(other);
    const fought = await other.launched();
    seeHealth(fought, 33, 0);
    fought.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(cardOf(other.addText)).not.toContain('draw');
    other.scene.shutdown();
  });

  it('leaves the contest unresolved when the game is closed mid-fight', async () => {
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    await m.launched();
    m.events.emit('destroy');
    await flush();
    expect(m.run.fights).toBe(0);
    expect(loadBoardRun(localStorage)).toMatchObject({ fights: 0, state: { turn: 0 } }); // saved before the fight
    expect(document.querySelectorAll('#liveRegion, #liveRegionAssertive')).toHaveLength(0);
  });

  it('ignores keys while fighting, then lets the computer move and contest again', async () => {
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    const launch = await m.launched();
    const cursor = { ...modelOf(m.scene).cursor };
    m.press('ArrowLeft');
    m.scene.update(10);
    m.release('ArrowLeft');
    expect(modelOf(m.scene).cursor).toEqual(cursor);
    seeHealth(launch, 33, 0);
    launch.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(m.run.state.turn).toBe(1);
    offerContest(m.run);
    m.scene.update(1000);
    m.scene.update(9100); // the card times out
    m.scene.update(9200);
    m.scene.update(9200 + AI_BEAT_MS);
    const second = await m.launched(2);
    seeHealth(second, 0, 12);
    second.onEnd?.({ winner: 1 } as never);
    await flush();
    expect(m.run.fights).toBe(2);
    expect(m.run.state.turn).toBe(0);
    m.scene.shutdown();
  });
});
