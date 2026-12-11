import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_SPEED_KEY } from '../platform/game-speed-setting';
import { battleSpeed, FixedStepDriver, MAX_FRAME_MS, MAX_STEPS_PER_FRAME, STEP_MS } from './fixed-step-driver';

function stubStorage(value: string | null): void {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === GAME_SPEED_KEY ? value : null) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('driver constants', () => {
  it('keeps the 50 Hz step, 250 ms frame clamp and 5-step cap', () => {
    expect(STEP_MS).toBe(20);
    expect(MAX_FRAME_MS).toBe(250);
    expect(MAX_STEPS_PER_FRAME).toBe(5);
  });

  it('the step cap bounds one frame and counts the dropped remainder', () => {
    let ticks = 0;
    const d = new FixedStepDriver({ tick: () => ticks++, now: () => 0 });
    d.frame(MAX_FRAME_MS);
    expect(ticks).toBe(MAX_STEPS_PER_FRAME);
    expect(d.droppedFrames).toBe(1);
  });
});

describe('battleSpeed', () => {
  it('uses the saved Settings speed offline', () => {
    stubStorage('turbo');
    expect(battleSpeed({ online: false, replay: false })).toBe(1.5);
  });

  it('is always 1x online and in replays', () => {
    stubStorage('turbo');
    expect(battleSpeed({ online: true, replay: false })).toBe(1);
    expect(battleSpeed({ online: false, replay: true })).toBe(1);
  });

  it('falls back to 1x for an unknown value or throwing storage', () => {
    stubStorage('warp');
    expect(battleSpeed({ online: false, replay: false })).toBe(1);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get(): never {
        throw new Error('denied');
      },
    });
    expect(battleSpeed({ online: false, replay: false })).toBe(1);
  });
});
