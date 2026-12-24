import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { Board } from './Board';
import type { BoardFightResult } from './board-fight-runner';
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
  scene.fightRunner = () => new Promise<BoardFightResult>(() => undefined);
  Object.assign(scene, { add: { graphics: () => (nGfx++ % 2 === 0 ? gfx : flashGfx), text: addText }, input: { keyboard }, events: { once: vi.fn(), on: vi.fn(), off: vi.fn(), emit }, game: { events: { on: vi.fn(), off: vi.fn() } }, scale: { width: 800, height: 600 } });
  const listeners = (): number => [...handlers.values()].reduce((n, s) => n + s.size, 0);
  const press = (code: string): void => { for (const fn of handlers.get('keydown') ?? []) (fn as (e: { code: string }) => void)({ code }); };
  const release = (code: string): void => { for (const fn of handlers.get('keyup') ?? []) (fn as (e: { code: string }) => void)({ code }); };
  return { scene, gfx, listeners, emit, press, release, cardText, addText };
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
    expect(runner).toHaveBeenCalledWith(expect.objectContaining({ attackerHero: piece.hero.id }));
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
