import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { screenBoard } from '../app/board-layout';
import { newBoardRun } from '../app/board-run';

/** 2D context stand-in, enough to compose token faces and the ember floor. */
function fakeContext() {
  const ctx = {
    drawImage: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), save: vi.fn(), restore: vi.fn(), clip: vi.fn(), fillRect: vi.fn(), stroke: vi.fn(),
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(65) }),
    putImageData: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
}

/** A Board whose texture manager keeps real keys: the installed art plus whatever the scene composes or removes. */
function started() {
  const m = make({ art: true });
  const installed = (k: string): boolean => k.startsWith('bg:') || k.startsWith('map:');
  const made = new Set<string>();
  const remove = vi.fn((k: string) => { made.delete(k); });
  Object.assign(m.scene, {
    textures: {
      exists: (k: string) => installed(k) || made.has(k),
      get: () => ({ has: () => false, add: vi.fn(), getSourceImage: () => ({ width: 20, height: 20 }) }),
      addCanvas: (k: string) => { made.add(k); },
      getTextureKeys: () => [...made],
      remove,
    },
  });
  m.scene.create(newBoardRun(1));
  let time = 0;
  const resize = (width: number, height: number): void => {
    Object.assign(m.scene.scale, { width, height });
    m.scene.update((time += 16));
  };
  const faces = (): string[] => [...made].filter((k) => k.startsWith('board:face:')).sort();
  /** Texture keys of the token images on screen. */
  const drawn = (): string[] => m.images.filter((i) => i.visible && i.key.startsWith('board:face:')).map((i) => i.key).sort();
  return { ...m, made, remove, resize, faces, drawn };
}

beforeEach(fakeContext);
afterEach(() => { vi.restoreAllMocks(); });

describe('Board textures across view sizes', () => {
  it('keeps one token face per piece however often the view changes size, and only drawn ones', () => {
    const b = started();
    for (const [w, h] of [[800, 600], [1280, 720], [1920, 1080], [800, 600], [1600, 900], [2560, 1440]] as const) {
      b.resize(w, h);
      expect(b.faces(), `faces at ${String(w)}x${String(h)}`).toHaveLength(16);
      expect(b.drawn(), 'every drawn token still has its texture').toEqual(b.faces());
      expect(b.made.has('board:ember'), 'the floor art is composed once and kept').toBe(true);
    }
  });

  it('grows the status panel to hold a long caption, such as the end card line, and shrinks it back', () => {
    const b = started();
    b.resize(1280, 720);
    const top = screenBoard(1280, 720).board.y;
    /** Height of the status panel as last filled: the panel at the left edge, level with the board's top. */
    const panelHeight = (): number => b.extra.flatMap((g) => g.fillRect.mock.invocationCallOrder.map((order, i) => ({ order, call: g.fillRect.mock.calls[i] as number[] })))
      .filter((c) => c.call[0] === 14 && c.call[1] === top).sort((a, c) => a.order - c.order).at(-1)?.call[3] ?? 0;
    const afterUpdate = (captionHeight: number): void => {
      Object.assign(b.cardText, { height: captionHeight }); // the stand-in gives every Text the same object
      for (const [event, fn] of b.events.on.mock.calls as [string, () => void][]) if (event === 'postupdate') fn();
    };
    expect(panelHeight()).toBe(236);
    afterUpdate(250); // ten rows of 25 px, under the two rows of the power points
    expect(panelHeight()).toBeGreaterThanOrEqual(86 + 250);
    afterUpdate(50);
    expect(panelHeight()).toBe(236);
  });

  it('names the side key as the end card does', () => {
    const b = started();
    b.resize(1280, 720);
    const texts = (b.addText.mock.calls as unknown[][]).map((c) => c[2]);
    expect(texts).toEqual(expect.arrayContaining(['You', 'The computer']));
    expect(texts.filter((t) => /player (one|two)/i.test(String(t)))).toEqual([]);
  });

  it('removes nothing when the squares keep their size', () => {
    const b = started();
    b.resize(1280, 720);
    const before = b.faces();
    b.remove.mockClear();
    // Wider than 16:9 (the wide view a fight can leave behind): the height still sets the squares.
    b.resize(1700, 720);
    b.resize(1280, 720);
    expect(b.remove).not.toHaveBeenCalled();
    expect(b.faces()).toEqual(before);
  });
});
