import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { readHitFx, registerFxProbe } from './fx-probe';

const scene = (): Phaser.Scene => ({}) as unknown as Phaser.Scene;

describe('registerFxProbe', () => {
  it('reads zeros for a scene with nothing registered', () => {
    expect(readHitFx(scene())).toEqual({ streaks: 0, streakAge: 0, shakeX: 0, shakeY: 0 });
  });

  it('registers a getter that readHitFx reads', () => {
    const s = scene();
    registerFxProbe(s, 'streaks', () => ({ count: 3, age: 40 }));
    registerFxProbe(s, 'shake', () => ({ x: 2, y: -1 }));
    expect(readHitFx(s)).toEqual({ streaks: 3, streakAge: 40, shakeX: 2, shakeY: -1 });
  });

  it('a second call for the same key replaces the getter, without throwing or double-registering', () => {
    const s = scene();
    let firstCalls = 0;
    let secondCalls = 0;
    registerFxProbe(s, 'streaks', () => { firstCalls++; return { count: 1, age: 1 }; });
    expect(() => {
      registerFxProbe(s, 'streaks', () => { secondCalls++; return { count: 5, age: 9 }; });
    }).not.toThrow();
    expect(readHitFx(s).streaks).toBe(5);
    expect(firstCalls).toBe(0);
    expect(secondCalls).toBe(1);
  });

  it('keeps registrations per scene and per key', () => {
    const a = scene();
    const b = scene();
    registerFxProbe(a, 'streaks', () => ({ count: 2, age: 7 }));
    registerFxProbe(a, 'shake', () => ({ x: 1, y: 1 }));
    registerFxProbe(b, 'shake', () => ({ x: 4, y: 4 }));
    expect(readHitFx(a)).toEqual({ streaks: 2, streakAge: 7, shakeX: 1, shakeY: 1 });
    expect(readHitFx(b)).toEqual({ streaks: 0, streakAge: 0, shakeX: 4, shakeY: 4 });
  });
});
