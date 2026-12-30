import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAUSE_OVERLAY_ID } from '@game/a11y/pause-dialog';
import { watchPadMoves } from '@game/app/first-run-pad';

let down: number[] = [];
let stick = 0;
let frames: FrameRequestCallback[] = [];
const moved = vi.fn();

const pad = () => ({
  index: 0,
  connected: true,
  axes: [stick, 0],
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});
function frame(): void {
  const run = frames;
  frames = [];
  for (const f of run) f(0);
}
function start(ended: () => boolean = () => false): HTMLElement {
  const card = document.createElement('div');
  document.body.append(card);
  watchPadMoves(card, ended, moved);
  return card;
}

describe('watchPadMoves', () => {
  beforeEach(() => {
    down = [];
    stick = 0;
    frames = [];
    moved.mockClear();
    vi.stubGlobal('navigator', { getGamepads: () => [pad()] });
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('calls once for a new button press, then stops watching', () => {
    start();
    frame();
    expect(moved).not.toHaveBeenCalled();
    down = [0];
    frame();
    expect(moved).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });

  it('counts a stick push', () => {
    start();
    stick = 1;
    frame();
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it('ignores a button held since before it started, until pressed again', () => {
    down = [0];
    start();
    frame();
    expect(moved).not.toHaveBeenCalled();
    down = [];
    frame();
    down = [0];
    frame();
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it('ignores the pause button', () => {
    start();
    down = [9];
    frame();
    expect(moved).not.toHaveBeenCalled();
  });

  it('ignores presses on the pause screen, the closing one included', () => {
    start();
    const pause = document.createElement('div');
    pause.id = PAUSE_OVERLAY_ID;
    document.body.append(pause);
    down = [0];
    frame();
    down = [];
    frame();
    down = [1];
    pause.remove();
    frame();
    expect(moved).not.toHaveBeenCalled();
    down = [1, 2];
    frame();
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it('stops when ended or when the card leaves the page', () => {
    start(() => true);
    frame();
    expect(frames).toHaveLength(0);
    const card = start();
    card.remove();
    down = [0];
    frame();
    expect(moved).not.toHaveBeenCalled();
    expect(frames).toHaveLength(0);
  });

  it('survives a browser that throws on reading pads', () => {
    vi.stubGlobal('navigator', { getGamepads: () => { throw new Error('SecurityError'); } });
    start();
    frame();
    expect(moved).not.toHaveBeenCalled();
    expect(frames).toHaveLength(1);
  });
});
