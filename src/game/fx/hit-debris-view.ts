import type Phaser from 'phaser';
import type { Element } from '@core/index';
import { DEBRIS_POOL, debrisCount, debrisPiece } from './hit-debris';

/** The defender debris layer (hit-debris.ts): a few element pieces shed from the victim, in one Graphics; exists only while pieces fly. */
export interface DebrisLayer {
  /** Shed pieces of `element` from (x, y), thrown towards `dirX`, by hit strength 0..3. */
  spawn(x: number, y: number, dirX: number, element: Element, strength: number): void;
}

/** Paused (manual stepping): a new piece starts this far in, so a held frame shows it already out of the body. */
const HELD_START_MS = 300;

interface Shed {
  x: number;
  y: number;
  sign: number;
  element: Element;
  strength: number;
  index: number;
  age: number;
}

export function createDebrisLayer(scene: Phaser.Scene, paused: () => boolean): DebrisLayer {
  const live: Shed[] = [];
  let gfx: Phaser.GameObjects.Graphics | undefined;
  let attached = false;
  const detach = (): void => {
    if (!attached) return;
    attached = false;
    scene.events.off('update', tick);
    scene.events.off('shutdown', drop);
    scene.events.off('destroy', drop);
  };
  const drop = (): void => {
    live.length = 0;
    gfx = undefined;
    detach();
  };
  function tick(_time: number, delta: number): void {
    if (!gfx) return;
    const held = paused();
    gfx.clear();
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      if (!s) continue;
      if (!held) s.age += delta;
      const p = debrisPiece(s.element, s.index, s.age, s.sign, s.strength);
      if (!p) {
        live.splice(i, 1);
        continue;
      }
      const x = s.x + p.dx;
      const y = s.y + p.dy;
      const r = p.size;
      if (p.shape === 'slashes') {
        gfx.lineStyle(r * 1.2, p.rim, 0.4 * p.alpha).lineBetween(x - r * 2.6 * s.sign, y, x + r * 2.6 * s.sign, y);
        gfx.lineStyle(Math.max(1.2, r * 0.6), p.core, p.alpha).lineBetween(x - r * 2.2 * s.sign, y, x + r * 2.2 * s.sign, y);
        continue;
      }
      gfx.fillStyle(p.rim, 0.55 * p.alpha).fillCircle(x, y + 1, r * 1.35);
      gfx.fillStyle(p.body, p.alpha);
      if (p.shape === 'chips') gfx.fillTriangle(x - r, y + r * 0.8, x + r, y + r * 0.4, x - r * 0.1, y - r * 1.1);
      else if (p.shape === 'shards') gfx.fillTriangle(x, y - r * 1.6, x + r * 0.8, y, x, y + r * 1.6);
      else {
        gfx.fillCircle(x, y, r);
        gfx.fillStyle(p.core, p.alpha * 0.9).fillCircle(x - r * 0.25, y - r * 0.25, r * 0.45);
      }
    }
    if (live.length === 0) detach();
  }
  return {
    spawn(x, y, dirX, element, strength): void {
      const n = debrisCount(strength);
      gfx ??= scene.add.graphics().setName('hit-debris').setDepth(11.8);
      if (!attached) {
        attached = true;
        scene.events.on('update', tick);
        scene.events.once('shutdown', drop);
        scene.events.once('destroy', drop);
      }
      const s = Math.min(3, Math.max(0, Math.floor(strength)));
      for (let i = 0; i < n && live.length < DEBRIS_POOL; i++) live.push({ x, y, sign: dirX < 0 ? -1 : 1, element, strength: s, index: i, age: paused() ? HELD_START_MS : 0 });
    },
  };
}
