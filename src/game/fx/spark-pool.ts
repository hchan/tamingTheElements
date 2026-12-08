import type Phaser from 'phaser';

/** Particles start a quarter of the way out, so a burst reads as a ring even on its first (or a paused) frame. */
const BURST_START = 0.25;
/** Pool size of spark dots: at most this many in flight; extra particles are dropped. */
export const SPARK_POOL = 64;

export type Spawn = (x: number, y: number, dx: number, dy: number, color: number, radius: number, life: number) => void;

/** The pooled spark dots (see inside); returns the `spawn` function. */
export function createSparkPool(scene: Phaser.Scene, paused: () => boolean): Spawn {
  // Pooled dots (at most SPARK_POOL): dots[0..live) are in flight, advanced by one scene update listener that only
  // exists while dots are in flight. Finished dots are swapped behind `live`, so nothing allocates after warm-up.
  interface Dot {
    circle: Phaser.GameObjects.Arc;
    x0: number;
    y0: number;
    dx: number;
    dy: number;
    age: number;
    life: number;
  }
  const dots: Dot[] = [];
  let live = 0;
  let attached = false;
  const detach = (): void => {
    if (!attached) return;
    attached = false;
    scene.events.off('update', tick);
    scene.events.off('shutdown', drop);
    scene.events.off('destroy', drop);
  };
  /** Scene is going away: Phaser destroys the circles with it, so just forget them. */
  const drop = (): void => {
    dots.length = 0;
    live = 0;
    detach();
  };
  function tick(_time: number, delta: number): void {
    if (paused()) return;
    for (let i = live - 1; i >= 0; i--) {
      const d = dots[i];
      if (!d) continue;
      d.age += delta;
      const t = d.age / d.life;
      if (t >= 1) {
        d.circle.setVisible(false);
        live--;
        dots[i] = dots[live] ?? d;
        dots[live] = d;
        continue;
      }
      const k = BURST_START + (1 - BURST_START) * t;
      d.circle.setPosition(d.x0 + d.dx * k, d.y0 + d.dy * k).setAlpha(1 - t);
    }
    if (live === 0) detach();
  }
  const attach = (): void => {
    if (attached) return;
    attached = true;
    scene.events.on('update', tick);
    scene.events.once('shutdown', drop);
    scene.events.once('destroy', drop);
  };
  return (x: number, y: number, dx: number, dy: number, color: number, radius: number, life: number): void => {
    if (live >= SPARK_POOL) return;
    let d = dots[live];
    if (!d) {
      d = { circle: scene.add.circle(0, 0, radius, color).setDepth(10), x0: 0, y0: 0, dx: 0, dy: 0, age: 0, life };
      dots.push(d);
    }
    d.circle.setRadius(radius).setFillStyle(color).setPosition(x + dx * BURST_START, y + dy * BURST_START).setAlpha(1).setVisible(true);
    d.x0 = x;
    d.y0 = y;
    d.dx = dx;
    d.dy = dy;
    d.age = 0;
    d.life = life;
    live++;
    attach();
  };
}
