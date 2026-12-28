import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';

function started() {
  const m = make();
  const run = newBoardRun(1);
  m.scene.create(run);
  return { ...m, run };
}

function stubPad(pressedIndex: number): void {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === pressedIndex, value: i === pressedIndex ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

describe('Board scene concede input', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('pad button 8, pressed, released and pressed again, ends the run for the side to move', () => {
    stubPad(8);
    const { scene, run } = started();
    const side = run.state.turn;
    scene.update(0);
    scene.update(16); // still held: not a second press
    expect(run.state.endedBy).toBeNull();
    stubPad(-1);
    scene.update(32);
    stubPad(8);
    scene.update(48);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('two separate Backspace presses end the run for the side to move', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run, press, release } = started();
    const side = run.state.turn;
    press('Backspace');
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
    release('Backspace');
    press('Backspace');
    scene.update(16);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('keeps taking the keys when the gamepads cannot be read, and says so once', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', { getGamepads: () => { throw new Error('pads blocked'); } });
    const { scene, run, press, release } = started();
    press('Backspace');
    expect(() => { scene.update(0); }).not.toThrow();
    release('Backspace');
    press('Backspace');
    scene.update(16);
    expect(run.state.endedBy).not.toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });

  it('no input leaves the run going', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run } = started();
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
  });
});

describe('Board scene leave by pad', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('Start leaves for the menu once per press, and not while a hero is picked', () => {
    stubPad(-1);
    const { scene, run } = started();
    const leave = vi.fn();
    (scene as unknown as { leave: () => void }).leave = leave;
    scene.update(0);
    stubPad(9);
    scene.update(16);
    scene.update(32); // still held
    expect(leave).toHaveBeenCalledTimes(1);
    const piece = run.state.pieces.find((p) => p.side === run.state.turn);
    if (piece === undefined) throw new Error('no piece');
    (scene as unknown as { model: { cursor: object } }).model.cursor = { x: piece.x, y: piece.y, selected: piece.id, targets: [] };
    stubPad(-1);
    scene.update(48);
    stubPad(9);
    scene.update(64);
    expect(leave).toHaveBeenCalledTimes(1);
  });
});
