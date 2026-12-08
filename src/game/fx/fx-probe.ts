import type Phaser from 'phaser';

/** Test-probe read-outs of the hit view effects (view layer only; the layers register a getter per scene, the `__TTE__.arena.hitFx` probe reads them). */
export interface HitFxReading {
  /** Live hit streak pieces (the fan's lines; 0 once it has faded). */
  streaks: number;
  /** Age in ms of the newest live streak (0 when none). */
  streakAge: number;
  /** The shake offset applied to the scroll in the latest render, in logical px (0 while no shake runs). */
  shakeX: number;
  shakeY: number;
}

interface Getters {
  streaks?: () => { count: number; age: number };
  shake?: () => { x: number; y: number };
}

const registry = new WeakMap<Phaser.Scene, Getters>();

/** Registers (or replaces) one getter of `scene`. */
export function registerFxProbe<K extends keyof Getters>(scene: Phaser.Scene, key: K, getter: NonNullable<Getters[K]>): void {
  const g = registry.get(scene) ?? {};
  g[key] = getter;
  registry.set(scene, g);
}

export function readHitFx(scene: Phaser.Scene): HitFxReading {
  const g = registry.get(scene);
  const s = g?.streaks?.() ?? { count: 0, age: 0 };
  const k = g?.shake?.() ?? { x: 0, y: 0 };
  return { streaks: s.count, streakAge: s.age, shakeX: k.x, shakeY: k.y };
}
