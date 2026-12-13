import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { Board } from './Board';
import { newBoardRun } from '../app/board-run';

function make() {
  const gfx = { clear: vi.fn(), fillStyle: vi.fn(), fillRect: vi.fn(), lineStyle: vi.fn(), strokeRect: vi.fn(), fillEllipse: vi.fn(), strokeEllipse: vi.fn(), destroy: vi.fn(), setDepth: () => gfx };
  const handlers = new Map<string, (e: { code: string }) => void>();
  const keyboard = {
    on: vi.fn((ev: string, fn: (e: { code: string }) => void) => { handlers.set(ev, fn); }),
    off: vi.fn(),
  };
  const scene = new Board();
  Object.assign(scene, { add: { graphics: () => gfx, text: () => { const t: Record<string, unknown> = { setText: vi.fn(() => t), destroy: vi.fn() }; for (const k of ['setOrigin', 'setDepth', 'setColor', 'setPosition', 'setVisible']) t[k] = () => t; return t; } }, input: { keyboard }, events: { once: vi.fn(), on: vi.fn(), off: vi.fn(), emit: vi.fn() }, game: { events: { on: vi.fn(), off: vi.fn() } }, scale: { width: 800, height: 600 } });
  const run = newBoardRun(1);
  scene.create(run);
  return { scene, run, press: (code: string) => { handlers.get('keydown')?.({ code }); } };
}

function stubPad(pressedIndex: number): void {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === pressedIndex, value: i === pressedIndex ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

describe('Board scene concede input', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('pad button 8 polled in update ends the run for the side to move', () => {
    stubPad(8);
    const { scene, run } = make();
    const side = run.state.turn;
    expect(run.state.endedBy).toBeNull();
    scene.update(0);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('a Backspace keydown before update ends the run for the side to move', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run, press } = make();
    const side = run.state.turn;
    press('Backspace');
    scene.update(0);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('no input leaves the run going', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run } = make();
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
  });
});
