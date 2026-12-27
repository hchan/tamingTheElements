import type Phaser from 'phaser';
import type { Element } from '@core/index';
import { BURST_COLOR, BURST_REACH, BURST_SHAPE, burstRadius, superBurst } from './super-burst';
import { embers, glowPair, mute, paintEmbers, softFill, softStroke, toPts } from './grim-fx';

/** Read-out for the test probe: the element burst's shape, age (view ticks) and path count while it is drawn. */
export interface SuperBurstState {
  readonly element: Element;
  readonly shape: string;
  readonly age: number;
  readonly paths: number;
}

export interface BurstSpec {
  element: Element;
  x: number;
  y: number;
  from: number;
  reduced: boolean;
}

/** The element burst outlives the cinematic: one Graphics redrawn on `postupdate` until its clock runs out. */
export function createBurst(scene: Phaser.Scene, tick: () => number, depth: number): { start(b: BurstSpec): void; stop(): void; dispose(): void; shown(): SuperBurstState | undefined } {
  let burstG: Phaser.GameObjects.Graphics | undefined;
  let burstGlow: Phaser.GameObjects.Graphics | undefined;
  let burst: BurstSpec | undefined;
  let burstShown: SuperBurstState | undefined;
  const drawBurst = (): void => {
    burstG?.clear();
    burstGlow?.clear();
    burstShown = undefined;
    if (!burst) return;
    const age = tick() - burst.from;
    const b = superBurst(burst.element, burst.x, burst.y, age, burst.reduced);
    if (!b) {
      burst = undefined;
      scene.events.off('postupdate', drawBurst);
      return;
    }
    const g = (burstG ??= scene.add.graphics().setDepth(depth));
    const glow = (burstGlow ??= scene.add.graphics().setDepth(depth + 0.1));
    const pair = glowPair(g, glow);
    const color = mute(BURST_COLOR[burst.element], 0.75, 0.85);
    for (const p of b.paths) {
      // Grim look (grim-fx.ts): a faint layered fill, a smoky underlay and soft additive glow strokes, no bold outline or white line.
      if (p.fill) softFill(g, p.pts, color, b.alpha);
      softStroke(pair, toPts(p.pts), p.closed, color, b.alpha);
    }
    paintEmbers(glow, embers(burst.x, burst.y, BURST_REACH * burstRadius(age, burst.reduced), age, burst.reduced, 36, 11), color, b.alpha);
    burstShown = { element: burst.element, shape: BURST_SHAPE[burst.element], age, paths: b.paths.length };
  };
  return {
    start(b): void {
      scene.events.off('postupdate', drawBurst);
      burst = b;
      scene.events.on('postupdate', drawBurst);
    },
    stop(): void {
      scene.events.off('postupdate', drawBurst);
      burst = undefined;
      drawBurst();
    },
    dispose(): void {
      scene.events.off('postupdate', drawBurst);
      burstG?.destroy();
      burstG = undefined;
      burstGlow?.destroy();
      burstGlow = undefined;
      burst = undefined;
    },
    shown: () => burstShown,
  };
}
