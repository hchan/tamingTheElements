import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));
// The Arena's own view layers need a real scene; the launch data is what these tests drive.
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: vi.fn() }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: vi.fn() }));
vi.mock('../app/ai-concede', () => ({ mountAiConcede: vi.fn() }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: vi.fn() }));

import { Board } from './Board';
import type { BoardFightResult } from './board-fight-runner';
import type { ArenaLaunch } from './launch';
import { newBoardRun, playMove, serializeBoardRun, type BoardRun } from '../app/board-run';
import { AI_BEAT_MS } from '../app/board-ai-turn';
import type { BoardFrameModel } from '../app/board-frame';
import { chooseBoardMove, legalMoves, seedSfc32, type Move, type Piece } from '../../core';

/** Chainable Text stand-in: the piece label pool calls setOrigin/setDepth/setColor/setPosition/setVisible. */
const chain = <T extends object>(o: T): T => { for (const k of ['setOrigin', 'setDepth', 'setColor', 'setPosition', 'setVisible']) (o as Record<string, unknown>)[k] = () => o; return o; };

function make() {
  const gfx = { clear: vi.fn(), fillStyle: vi.fn(), fillRect: vi.fn(), lineStyle: vi.fn(), strokeRect: vi.fn(), fillEllipse: vi.fn(), strokeEllipse: vi.fn(), destroy: vi.fn(), setDepth: () => gfx };
  const handlers = new Map<string, Set<unknown>>();
  const keyboard = {
    on: vi.fn((ev: string, fn: unknown) => {
      if (!handlers.has(ev)) handlers.set(ev, new Set());
      handlers.get(ev)?.add(fn);
    }),
    off: vi.fn((ev: string, fn: unknown) => { handlers.get(ev)?.delete(fn); }),
  };
  const emit = vi.fn();
  const cardText = chain({ setText: vi.fn(() => cardText), destroy: vi.fn() });
  const addText = vi.fn(() => cardText);
  const flashGfx = { ...gfx, clear: vi.fn(), destroy: vi.fn(), setDepth: () => flashGfx };
  let nGfx = 0;
  const scene = new Board();
  const defaultRunner = scene.fightRunner;
  scene.fightRunner = () => new Promise<BoardFightResult>(() => undefined);
  Object.assign(scene, { add: { graphics: () => (nGfx++ % 2 === 0 ? gfx : flashGfx), text: addText }, input: { keyboard }, events: { once: vi.fn(), on: vi.fn(), off: vi.fn(), emit }, game: { events: { on: vi.fn(), off: vi.fn() } }, scale: { width: 800, height: 600 } });
  const listeners = (): number => [...handlers.values()].reduce((n, s) => n + s.size, 0);
  const press = (code: string): void => { for (const fn of handlers.get('keydown') ?? []) (fn as (e: { code: string }) => void)({ code }); };
  const release = (code: string): void => { for (const fn of handlers.get('keyup') ?? []) (fn as (e: { code: string }) => void)({ code }); };
  return { scene, gfx, listeners, emit, press, release, cardText, addText, defaultRunner };
}

describe('Board scene', () => {
  it('leaves no listeners and destroys the Graphics once on shutdown', () => {
    const { scene, gfx, listeners } = make();
    scene.create(newBoardRun(1));
    expect(listeners()).toBe(2);
    scene.shutdown();
    scene.shutdown();
    expect(listeners()).toBe(0);
    expect(gfx.destroy).toHaveBeenCalledTimes(1);
  });

  describe('game destroy', () => {
    /** Replaces the mock events with a real emitter (like mount() in hud-shutdown.dom.test.ts). */
    function withEmitter() {
      const m = make();
      const subs = new Map<string, Set<(...a: unknown[]) => void>>();
      const events = {
        on: (ev: string, fn: (...a: unknown[]) => void) => { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev)?.add(fn); },
        once: (ev: string, fn: (...a: unknown[]) => void) => {
          const w = (...a: unknown[]): void => { subs.get(ev)?.delete(w); fn(...a); };
          events.on(ev, w);
        },
        off: (ev: string, fn: (...a: unknown[]) => void) => { subs.get(ev)?.delete(fn); },
        emit: (ev: string, ...a: unknown[]) => { for (const fn of [...(subs.get(ev) ?? [])]) fn(...a); },
      };
      Object.assign(m.scene, { events, game: { events: { on: vi.fn(), off: vi.fn() } } });
      return m;
    }

    it('removes the live regions and the test hook on DESTROY (game.destroy never sends SHUTDOWN)', () => {
      const { scene } = withEmitter();
      (window as unknown as { __TTE__: object }).__TTE__ = {};
      scene.create(newBoardRun(1));
      expect(document.getElementById('liveRegion')).not.toBeNull();
      expect(window.__TTE__?.board).toBeDefined();
      (scene.events as unknown as { emit: (e: string) => void }).emit('destroy');
      expect(document.getElementById('liveRegion')).toBeNull();
      expect(window.__TTE__?.board).toBeUndefined();
    });

    it('leaves no duplicate live regions after two create then destroy cycles', () => {
      for (let i = 0; i < 2; i++) {
        const { scene } = withEmitter();
        scene.create(newBoardRun(1));
        (scene.events as unknown as { emit: (e: string) => void }).emit('destroy');
      }
      expect(document.querySelectorAll('#liveRegion').length).toBe(0);
    });

    it('runs the cleanup once when SHUTDOWN is followed by DESTROY', () => {
      const { scene, gfx } = withEmitter();
      scene.create(newBoardRun(1));
      const ev = scene.events as unknown as { emit: (e: string) => void };
      ev.emit('shutdown');
      ev.emit('destroy');
      expect(gfx.destroy).toHaveBeenCalledTimes(1);
    });
  });

  it('draws the frame items on update', () => {
    const { scene, gfx } = make();
    scene.create(newBoardRun(1));
    scene.update(0);
    expect(gfx.clear).toHaveBeenCalledTimes(1);
    expect(gfx.fillRect.mock.calls.length).toBeGreaterThan(0);
    expect(gfx.strokeRect).toHaveBeenCalled();
  });

  it('emits board-line when R is pressed over a piece, and nothing on an idle frame', () => {
    const { scene, emit, press } = make();
    scene.create(newBoardRun(1));
    scene.update(0);
    expect(emit).not.toHaveBeenCalled();
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const piece = m.run.state.pieces[0] as Piece;
    m.cursor = { ...m.cursor, x: piece.x, y: piece.y };
    press('KeyR');
    scene.update(16);
    expect(emit).toHaveBeenCalledWith('board-line', expect.any(String));
  });

  it('emits board-fight with the request and pending move when a contest is confirmed', () => {
    const { scene, emit, press } = make();
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    expect(emit).toHaveBeenCalledWith('board-fight', { fight: expect.objectContaining({ stage: expect.any(String) as string }) as unknown, pending: targets[0] });
  });

  it('resolveFight plays the pending contest, saves the run, emits board-line and then does nothing', () => {
    localStorage.clear();
    const { scene, emit, press } = make();
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    const turn = m.run.state.turn;
    emit.mockClear();
    scene.resolveFight(true);
    expect(m.run.state.turn).not.toBe(turn);
    expect(localStorage.getItem('tte.board.v1')).not.toBeNull();
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('board-line', expect.any(String));
    emit.mockClear();
    scene.resolveFight(true);
    expect(emit).not.toHaveBeenCalled();
  });

  it('shows the result card after a fight resolves, holds input, then returns to the grid', async () => {
    localStorage.clear();
    const { scene, gfx, press, cardText, addText } = make();
    scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 33, defenderHp: 0 });
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    await Promise.resolve();
    await Promise.resolve();
    const shown = addText.mock.calls.filter((c) => String((c as unknown[])[2]).includes('33 health left'));
    expect(shown).toHaveLength(1);
    expect(String((shown[0] as unknown[])[2])).toMatch(/wins on .* stage/);
    gfx.clear.mockClear();
    scene.update(100);
    scene.update(200);
    press('Enter');
    scene.update(300);
    expect(cardText.destroy).not.toHaveBeenCalled();
    expect(gfx.clear).not.toHaveBeenCalled();
    press('Space');
    scene.update(600);
    expect(cardText.destroy).toHaveBeenCalledTimes(1);
    expect(gfx.clear).toHaveBeenCalledTimes(1);
  });

  it('runs the fight for a confirmed contest, once, and resolves it with the result', async () => {
    localStorage.clear();
    const { scene, emit, press } = make();
    const runner = vi.fn(() => Promise.resolve({ attackerWins: false, attackerHp: 0, defenderHp: 40 }));
    scene.fightRunner = runner;
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    scene.update(16);
    expect(runner).toHaveBeenCalledTimes(1);
    expect(runner).toHaveBeenCalledWith(expect.objectContaining({ attackerHero: piece.hero.id }), piece.side);
    const turn = m.run.state.turn;
    emit.mockClear();
    await Promise.resolve();
    await Promise.resolve();
    expect(m.run.state.turn).not.toBe(turn);
    expect(emit).toHaveBeenCalledWith('board-line', expect.any(String));
    expect(m.run.fights).toBe(1);
  });

  it('logs, announces and clears the contest when the fight runner rejects, without re-running it', async () => {
    localStorage.clear();
    const { scene, emit, press } = make();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const runner = vi.fn(() => Promise.reject(new Error('boom')));
    scene.fightRunner = runner;
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    emit.mockClear();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(err).toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith('board-line', expect.stringContaining('could not finish'));
    const priv = scene as unknown as { fighting: boolean; pending: unknown };
    expect(priv.fighting).toBe(false);
    expect(priv.pending).toBeUndefined();
    scene.update(16);
    scene.update(32);
    expect(runner).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });
});

describe('Board scene AI opponent', () => {
  const modelOf = (scene: Board): BoardFrameModel => (scene as unknown as { model: BoardFrameModel }).model;
  const sideOne = (run: BoardRun): string => JSON.stringify(run.state.pieces.filter((p) => p.side === 1).map((p) => [p.id, p.x, p.y]));
  const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

  /** A scene on a run where side 0 has made its first move, so the AI is to play. */
  function onAiTurn(seed = 1) {
    const m = make();
    const run = newBoardRun(seed);
    playMove(run, legalMoves(run.state)[0] as Move);
    m.scene.create(run);
    return { ...m, run };
  }

  it('moves side 1 after a beat with no key pressed', () => {
    const { scene, run, emit } = onAiTurn();
    const before = sideOne(run);
    scene.update(1000);
    scene.update(1000 + AI_BEAT_MS - 1);
    expect(sideOne(run)).toBe(before);
    expect(run.state.turn).toBe(1);
    scene.update(1000 + AI_BEAT_MS);
    expect(sideOne(run)).not.toBe(before);
    expect(run.state.turn).toBe(0);
    expect(emit).toHaveBeenCalledWith('board-line', expect.stringContaining('moves to'));
  });

  it('plays its move after the player confirms one with the keys', () => {
    const { scene, press, release } = make();
    const run = newBoardRun(1);
    scene.create(run);
    const move = legalMoves(run.state)[0] as Move;
    modelOf(scene).cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] };
    press('Enter');
    scene.update(0);
    release('Enter');
    expect(run.state.turn).toBe(1);
    scene.update(16);
    scene.update(16 + AI_BEAT_MS);
    expect(run.state.turn).toBe(0);
  });

  it('ignores the player during its turn: no cursor move, no selection, no concede', () => {
    const { scene, run, press } = onAiTurn();
    const own = run.state.pieces.find((p) => p.side === 1) as Piece;
    const m = modelOf(scene);
    m.cursor = { ...m.cursor, x: own.x, y: own.y };
    press('ArrowLeft');
    press('Enter');
    press('Backspace');
    scene.update(0);
    scene.update(100);
    expect(m.cursor).toEqual({ x: own.x, y: own.y, selected: -1, targets: [] });
    expect(run.state.endedBy).toBeNull();
  });

  it('closing the scene mid-beat plays nothing, and a restart counts a fresh beat', () => {
    const open = onAiTurn();
    const closed = onAiTurn();
    const before = sideOne(closed.run);
    open.scene.update(0);
    closed.scene.update(0);
    closed.scene.shutdown();
    closed.emit.mockClear();
    open.scene.update(AI_BEAT_MS);
    closed.scene.update(AI_BEAT_MS);
    expect(open.run.state.turn).toBe(0); // the control: the scene left open did move
    expect(sideOne(closed.run)).toBe(before);
    expect(closed.emit).not.toHaveBeenCalled();
    closed.scene.create(closed.run);
    closed.scene.update(10 * AI_BEAT_MS);
    expect(sideOne(closed.run)).toBe(before);
    closed.scene.update(11 * AI_BEAT_MS);
    expect(sideOne(closed.run)).not.toBe(before);
  });

  it('runs its contest through the fight runner and the card, and leaves no selection behind', async () => {
    localStorage.clear();
    const { scene, run, cardText } = onAiTurn();
    const runner = vi.fn(() => Promise.resolve({ attackerWins: true, attackerHp: 20, defenderHp: 0 }));
    scene.fightRunner = runner;
    const mine = run.state.pieces.find((p) => p.side === 0) as Piece;
    const theirs = run.state.pieces.find((p) => p.side === 1) as Piece;
    mine.x = theirs.x;
    mine.y = theirs.y - 1;
    mine.hp = 1; // a contest the AI wins by health, so it takes it
    scene.update(0);
    scene.update(AI_BEAT_MS);
    expect(runner).toHaveBeenCalledTimes(1);
    await flush();
    expect(run.fights).toBe(1);
    expect(run.state.turn).toBe(0);
    expect(modelOf(scene).cursor.selected).toBe(-1);
    scene.update(AI_BEAT_MS + 1000);
    scene.update(AI_BEAT_MS + 7000);
    expect(cardText.destroy).toHaveBeenCalled();
  });

  it('does not retry a failed contest by itself; a confirm retries it', async () => {
    localStorage.clear();
    const { scene, run, press, emit } = onAiTurn();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const runner = vi.fn(() => Promise.reject(new Error('boom')));
    scene.fightRunner = runner;
    const mine = run.state.pieces.find((p) => p.side === 0) as Piece;
    const theirs = run.state.pieces.find((p) => p.side === 1) as Piece;
    mine.x = theirs.x;
    mine.y = theirs.y - 1;
    mine.hp = 1;
    scene.update(0);
    scene.update(AI_BEAT_MS);
    await flush();
    expect(emit).toHaveBeenCalledWith('board-line', expect.stringContaining('Press confirm to try again'));
    scene.update(10 * AI_BEAT_MS);
    scene.update(20 * AI_BEAT_MS);
    expect(runner).toHaveBeenCalledTimes(1);
    press('Space');
    scene.update(21 * AI_BEAT_MS);
    scene.update(22 * AI_BEAT_MS);
    scene.update(23 * AI_BEAT_MS);
    expect(runner).toHaveBeenCalledTimes(2);
    await flush();
    err.mockRestore();
  });

  it('plays a whole run to its end against the AI, the same way every time', async () => {
    const play = async (): Promise<{ saved: string; aiMoves: number }> => {
      localStorage.clear();
      const { scene, press, release } = make();
      const run = newBoardRun(1);
      scene.fightRunner = (fight) => {
        const hp = (id: string): number => run.state.pieces.find((p) => p.hero.id === id)?.hp ?? 0;
        return Promise.resolve({ attackerWins: hp(fight.attackerHero) > hp(fight.defenderHero), attackerHp: 1, defenderHp: 0 });
      };
      scene.create(run);
      const player = seedSfc32(99, 'test-player');
      let aiMoves = 0;
      for (let i = 1, turn = run.state.turn; i < 1000 && run.state.endedBy === null; i++) {
        const now = i * 10_000; // past the beat and past any card
        if (run.state.turn === 0 && legalMoves(run.state).length > 0) {
          const move = chooseBoardMove(run.state, player);
          modelOf(scene).cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] };
          press('Enter');
        }
        scene.update(now);
        release('Enter');
        await flush();
        if (turn === 1 && run.state.turn === 0) aiMoves++;
        turn = run.state.turn;
      }
      expect(run.state.endedBy).not.toBeNull();
      scene.shutdown();
      return { saved: serializeBoardRun(run), aiMoves };
    };
    const first = await play();
    expect(first.aiMoves).toBeGreaterThanOrEqual(3);
    expect(await play()).toEqual(first);
  });
});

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
    expect(cardOf(m.addText)).toContain(`${named(mine.hero.id)} has 33 health left`);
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
    expect(cardOf(m.addText)).toContain(`${named(mine.hero.id)} has 21 health left`);
    m.scene.shutdown();
  });

  it.each([
    ['the attacker with more health', 50, 40, true],
    ['the defender on a tie', 40, 40, false],
  ] as const)('gives a drawn match to %s', async (_, mineHp, theirsHp, attackerStays) => {
    const m = onArena(newBoardRun(1));
    const { mine, theirs } = playerAttacks(m);
    const launch = await m.launched();
    seeHealth(launch, mineHp, theirsHp);
    launch.onEnd?.({ winner: -1 } as never);
    await flush();
    expect(pieceIds(m.run).includes(mine.id)).toBe(attackerStays);
    expect(pieceIds(m.run).includes(theirs.id)).toBe(!attackerStays);
    m.scene.shutdown();
  });

  it('counts Give up as a loss for the player, once, with no Restart to re-roll the contest', async () => {
    const m = onArena(newBoardRun(1));
    const { mine } = playerAttacks(m);
    const launch = await m.launched();
    expect(launch.onRestart).toBeUndefined();
    seeHealth(launch, 90, 10);
    launch.onConcede?.();
    launch.onEnd?.({ winner: 0 } as never);
    await flush();
    expect(m.plugin.wake).toHaveBeenCalledTimes(1);
    expect(m.run.fights).toBe(1);
    expect(pieceIds(m.run)).not.toContain(mine.id);
    expect(cardOf(m.addText)).toContain('10 health left');
    m.scene.shutdown();
  });

  it('leaves the contest unresolved when the game is closed mid-fight', async () => {
    const m = onArena(newBoardRun(1));
    playerAttacks(m);
    await m.launched();
    m.events.emit('destroy');
    await flush();
    expect(m.run.fights).toBe(0);
    expect(localStorage.getItem('tte.board.v1')).toBeNull();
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
    m.scene.update(7000); // the card times out
    m.scene.update(8000);
    m.scene.update(8000 + AI_BEAT_MS);
    const second = await m.launched(2);
    seeHealth(second, 0, 12);
    second.onEnd?.({ winner: 1 } as never);
    await flush();
    expect(m.run.fights).toBe(2);
    expect(m.run.state.turn).toBe(0);
    m.scene.shutdown();
  });
});

/** Puts an enemy next to a piece of the side to move until a contest move exists. */
function contestFor(run: BoardRun): { piece: Piece; targets: ReturnType<typeof legalMoves> } {
  const piece = run.state.pieces.find((p) => p.side === run.state.turn) as Piece;
  const enemy = run.state.pieces.find((p) => p.side !== run.state.turn) as Piece;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]] as const) {
    enemy.x = piece.x + dx;
    enemy.y = piece.y + dy;
    const targets = legalMoves(run.state).filter((l) => l.pieceId === piece.id && l.targetId === enemy.id);
    if (targets.length > 0) return { piece, targets };
  }
  throw new Error('no contest');
}
