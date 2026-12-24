import { vi } from 'vitest';
import { Board } from './Board';
import type { BoardFightResult } from './board-fight-runner';
import type { BoardRun } from '../app/board-run';
import { legalMoves, type Piece } from '../../core';

/** Chainable Text stand-in: the piece label pool calls setOrigin/setDepth/setColor/setPosition/setVisible. */
const chain = <T extends object>(o: T): T => { for (const k of ['setOrigin', 'setDepth', 'setColor', 'setPosition', 'setVisible']) (o as Record<string, unknown>)[k] = () => o; return o; };

/** A Board on stand-in Phaser parts; the test file itself must mock phaser. */
export function make() {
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

/** Puts an enemy next to a piece of the side to move until a contest move exists. */
export function contestFor(run: BoardRun): { piece: Piece; targets: ReturnType<typeof legalMoves> } {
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
