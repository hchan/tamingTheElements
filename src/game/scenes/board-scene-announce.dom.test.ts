import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

const speak = vi.fn();
vi.mock('../a11y/announcer', async (orig) => ({
  ...(await orig<typeof import('../a11y/announcer')>()),
  createLiveRegion: () => ({ speak, destroy: vi.fn() }),
}));

import { Board } from './Board';
import { newBoardRun } from '../app/board-run';
import { gfxStub } from './board-scene-testkit';

describe('Board scene announcer', () => {
  it('a board-line event sets the caption and speaks once; shutdown removes the listener and destroys the Text', () => {
    const handlers = new Map<string, (line: string) => void>();
    const textStub = () => {
      const t = { setText: vi.fn(), destroy: vi.fn(), setFontSize: () => t, setPosition: () => t, setWordWrapWidth: () => t, setOrigin: () => t };
      return t;
    };
    const text = textStub(); // the caption: the first Text the Board makes
    let made = 0;
    const events = {
      once: vi.fn(),
      on: vi.fn((ev: string, fn: (line: string) => void) => { handlers.set(ev, fn); }),
      off: vi.fn((ev: string) => { handlers.delete(ev); }),
    };
    const scene = new Board();
    Object.assign(scene, { add: { graphics: gfxStub, text: () => (made++ === 0 ? text : textStub()) }, textures: { exists: () => false }, input: { keyboard: { on: vi.fn(), off: vi.fn() } }, events, game: { events: { on: vi.fn(), off: vi.fn() } }, scale: { width: 800, height: 600 } });
    scene.create(newBoardRun(1));

    handlers.get('board-line')?.('Player one to move.');
    expect(text.setText).toHaveBeenCalledWith('Player one to move.');
    expect(speak).toHaveBeenCalledTimes(1);

    scene.shutdown();
    expect(handlers.has('board-line')).toBe(false);
    expect(text.destroy).toHaveBeenCalledTimes(1);
  });
});
