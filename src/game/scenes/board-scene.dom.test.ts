import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import type { Board } from './Board';
import { contestFor, make } from './board-scene-testkit';
import { BOARD_KEY, newBoardRun, playMove, serializeBoardRun, type BoardRun } from '../app/board-run';
import { BOARD_OTHER_TAB } from '../app/board-save';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { AI_BEAT_MS } from '../app/board-ai-turn';
import type { BoardFrameModel } from '../app/board-frame';
import { chooseBoardMove, legalMoves, seedSfc32, type Move, type Piece } from '../../core';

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

  it('warns when another tab changes the saved game, until shutdown', () => {
    const { scene } = make();
    const seen: string[] = [];
    resetNotices();
    const off = onNotice((m) => seen.push(m));
    const change = (key: string): boolean => window.dispatchEvent(new StorageEvent('storage', { key }));
    scene.create(newBoardRun(1));
    change('tte.tour.v1');
    expect(seen).toEqual([]);
    change(BOARD_KEY);
    expect(seen).toEqual([BOARD_OTHER_TAB]);
    scene.shutdown();
    change(BOARD_KEY);
    expect(seen).toEqual([BOARD_OTHER_TAB]);
    off();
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
    scene.update(0); // the new game's greeting
    emit.mockClear();
    scene.update(8);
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

  it.each([
    ['attacker', true],
    ['defender', false],
  ] as const)('the result card shows the board health of the winning %s, not the Arena health', async (_, attackerWins) => {
    localStorage.clear();
    const { scene, press, addText } = make();
    scene.fightRunner = () => Promise.resolve({ attackerWins, attackerHp: attackerWins ? 550 : 0, defenderHp: attackerWins ? 0 : 550 });
    scene.create(newBoardRun(1));
    const m = (scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(m.run);
    m.cursor = { ...m.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(0);
    await Promise.resolve();
    await Promise.resolve();
    const survivor = m.run.state.pieces.find((p) => p.id === (attackerWins ? piece.id : targets[0]?.targetId));
    if (survivor === undefined) throw new Error('no survivor');
    const card = addText.mock.calls.map((c) => String((c as unknown[])[2])).find((t) => t.includes('health left'));
    expect(card).toContain(`has ${String(survivor.hp)} health left`);
    expect(card).not.toContain('550');
    scene.shutdown();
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
    const shown = addText.mock.calls.filter((c) => String((c as unknown[])[2]).includes('health left'));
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
    expect(runner).toHaveBeenCalledWith(expect.objectContaining({ attackerHero: piece.hero.id }), piece.side, expect.any(Function));
    const turn = m.run.state.turn;
    emit.mockClear();
    await Promise.resolve();
    await Promise.resolve();
    expect(m.run.state.turn).not.toBe(turn);
    expect(emit).toHaveBeenCalledWith('board-line', expect.any(String));
    expect(m.run.fights).toBe(1);
  });

  it.each([
    ['the connection is up', true, 'Part of the game did not load. Reload the page to fix it.'],
    ['the browser is offline', false, 'Part of the game did not load. Your connection is down. Reload the page when it is back.'],
  ])('asks for a reload, not another try, when the fight code does not load and %s', async (_when, online, said) => {
    localStorage.clear();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
    const { scene, emit, press } = make();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    scene.fightRunner = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/arcade-setup.js'));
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
    expect(emit).toHaveBeenCalledWith('board-line', said);
    err.mockRestore();
    vi.restoreAllMocks();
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
    scene.update(AI_BEAT_MS + 9100);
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
