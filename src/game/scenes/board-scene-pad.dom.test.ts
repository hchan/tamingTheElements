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

  it('pad button 8 polled in update ends the run for the side to move', () => {
    stubPad(8);
    const { scene, run } = started();
    const side = run.state.turn;
    expect(run.state.endedBy).toBeNull();
    scene.update(0);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('a Backspace keydown before update ends the run for the side to move', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run, press } = started();
    const side = run.state.turn;
    press('Backspace');
    scene.update(0);
    expect(run.state.endedBy).not.toBeNull();
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });

  it('no input leaves the run going', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const { scene, run } = started();
    scene.update(0);
    expect(run.state.endedBy).toBeNull();
  });
});
