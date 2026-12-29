import { vi } from 'vitest';
import { Board } from './Board';
import type { BoardFightResult } from './board-fight-runner';
import type { BoardRun } from '../app/board-run';
import { inBounds, legalMoves, pieceAt, type Piece } from '../../core';

/** Chainable Text stand-in: the Board and its piece tokens call these setters. */
const chain = <T extends object>(o: T): T => { for (const k of ['setOrigin', 'setDepth', 'setColor', 'setPosition', 'setVisible', 'setFontSize', 'setWordWrapWidth']) (o as Record<string, unknown>)[k] = () => o; return o; };

/** Graphics stand-in with every call the Board's painting makes. */
export function gfxStub() {
  const g = { clear: vi.fn(), fillStyle: vi.fn(), fillRect: vi.fn(), lineStyle: vi.fn(), strokeRect: vi.fn(), fillEllipse: vi.fn(), strokeEllipse: vi.fn(), fillCircle: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), fillPath: vi.fn(), strokePath: vi.fn(), destroy: vi.fn() };
  const withDepth = Object.assign(g, { setDepth: vi.fn<(depth: number) => typeof g>() });
  withDepth.setDepth.mockReturnValue(withDepth);
  return withDepth;
}

/** Image stand-in; `key` is the last texture it was given. */
function imageStub(key: string) {
  const img = { key, visible: true, width: 1280, height: 1024, destroy: vi.fn(), setDepth: () => img, setTint: () => img, setScale: () => img, setDisplaySize: () => img, setPosition: () => img, setTexture: (k: string) => { img.key = k; return img; }, setVisible: (v: boolean) => { img.visible = v; return img; } };
  return img;
}

/** A Board on stand-in Phaser parts; the test file itself must mock phaser. With `art`, every texture is installed and images are recorded. */
export function make({ art = false } = {}) {
  const gfx = gfxStub();
  const handlers = new Map<string, Set<unknown>>();
  const keyboard = {
    on: vi.fn((ev: string, fn: unknown) => {
      if (!handlers.has(ev)) handlers.set(ev, new Set());
      handlers.get(ev)?.add(fn);
    }),
    off: vi.fn((ev: string, fn: unknown) => { handlers.get(ev)?.delete(fn); }),
  };
  const emit = vi.fn();
  const cardText = chain({ setText: vi.fn(() => cardText), destroy: vi.fn(), height: 80 });
  const addText = vi.fn(() => cardText);
  const flashGfx = gfxStub();
  const extra: ReturnType<typeof gfxStub>[] = [];
  let nGfx = 0;
  const graphics = () => {
    const n = nGfx++;
    if (n === 0) return gfx;
    if (n === 1) return flashGfx;
    const g = gfxStub();
    extra.push(g);
    return g;
  };
  const images: ReturnType<typeof imageStub>[] = [];
  const addImage = vi.fn((_x: number, _y: number, key: string) => { const img = imageStub(key); images.push(img); return img; });
  const textures = { exists: () => art, getTextureKeys: (): string[] => [], remove: vi.fn(), get: () => ({ has: () => false, add: vi.fn(), getSourceImage: () => ({ width: 1280, height: 720 }) }) };
  const scene = new Board();
  const defaultRunner = scene.fightRunner;
  scene.fightRunner = () => new Promise<BoardFightResult>(() => undefined);
  const events = { once: vi.fn(), on: vi.fn(), off: vi.fn(), emit };
  Object.assign(scene, { add: { graphics, text: addText, image: addImage }, textures, input: { keyboard }, events, game: { events: { on: vi.fn(), off: vi.fn() } }, scale: { width: 800, height: 600 } });
  const listeners = (): number => [...handlers.values()].reduce((n, s) => n + s.size, 0);
  const press = (code: string, repeat = false, target: EventTarget | null = null, mods: { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean } = {}): void => { for (const fn of handlers.get('keydown') ?? []) (fn as (e: { code: string; repeat: boolean; target: EventTarget | null }) => void)({ code, repeat, target, ...mods }); };
  const release = (code: string): void => { for (const fn of handlers.get('keyup') ?? []) (fn as (e: { code: string }) => void)({ code }); };
  return { scene, gfx, listeners, emit, events, images, extra, press, release, cardText, addText, defaultRunner };
}

/** Puts an enemy next to a piece of the side to move until a contest move exists. */
export function contestFor(run: BoardRun): { piece: Piece; targets: ReturnType<typeof legalMoves> } {
  const piece = run.state.pieces.find((p) => p.side === run.state.turn) as Piece;
  const enemy = run.state.pieces.find((p) => p.side !== run.state.turn) as Piece;
  for (const [dx, dy] of [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]] as const) {
    const [x, y] = [piece.x + dx, piece.y + dy];
    // Only an empty square on the board: a saved game with two pieces on one square is rejected.
    if (!inBounds(x, y) || pieceAt(run.state, x, y) !== undefined) continue;
    enemy.x = x;
    enemy.y = y;
    const targets = legalMoves(run.state).filter((l) => l.pieceId === piece.id && l.targetId === enemy.id);
    if (targets.length > 0) return { piece, targets };
  }
  throw new Error('no contest');
}
