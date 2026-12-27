import type Phaser from 'phaser';
import { SuperShape, type RenderView, type SimEvent } from '@core/index';
import { ELEMENT_COLORS } from './element-colors';
import { createSuperAreas, type SuperArea } from './super-area';

/**
 * Draws the box a live super damages with: the beam band, the vortex, the quake ground and the tidal wave. Without it the
 * cut-in ends and the damage comes from nothing. Muted element colour with a torn edge; behind the fighters, so both stay
 * readable. Reduced motion holds the edge still. The defence view mounts and feeds it.
 */

/** Over the trails and afterimages, under the fighters (0). */
const DEPTH = -0.15;
/** Px between the points of a torn edge, and how far they stray. */
const TOOTH = 40;
const TEAR = 14;
const GRIME = 0x1c1a18;
const BONE = 0xe8e0d0;

export interface SuperAreaPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

function mix(a: number, b: number, k: number): number {
  const at = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k) << shift;
  return at(16) | at(8) | at(0);
}

/** A repeatable 0..1 for tooth `i` of frame `f` (view only). */
const grain = (i: number, f: number): number => ((Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(f + 1, 0x85ebca6b)) >>> 16) / 65535;

/** A row of jagged teeth along the edge from (x, y) of `length` px, horizontal or vertical, biting inwards by `into`. */
function torn(g: Phaser.GameObjects.Graphics, x: number, y: number, length: number, across: boolean, into: number, frame: number): void {
  for (let at = 0, i = 0; at < length; at += TOOTH, i++) {
    const w = Math.min(TOOTH, length - at);
    const d = into * (4 + TEAR * grain(i, frame));
    if (across) g.fillTriangle(x + at, y, x + at + w, y, x + at + w / 2, y + d);
    else g.fillTriangle(x, y + at, x, y + at + w, x + d, y + at + w / 2);
  }
}

function draw(g: Phaser.GameObjects.Graphics, a: SuperArea, prefs: SuperAreaPrefs): void {
  const color = ELEMENT_COLORS[a.element];
  const body = mix(color, GRIME, 0.4);
  const edge = mix(color, BONE, 0.35);
  const frame = prefs.reduceMotion ? 0 : a.age >> 1;
  const { x, y, w, h } = a;
  if (a.shape === SuperShape.vortex) {
    const r = Math.min(w, h) / 4;
    g.fillStyle(body, 0.34).fillRoundedRect(x, y, w, h, r);
    g.lineStyle(6, edge, 0.7);
    const turn = prefs.reduceMotion ? 0 : a.age * 0.35;
    for (let ring = 1; ring <= 3; ring++) {
      const radius = (Math.min(w, h) / 2) * (ring / 3.2);
      for (let arm = 0; arm < 2; arm++) {
        const from = turn + arm * Math.PI + ring;
        g.beginPath().arc(x + w / 2, y + h / 2, radius, from, from + 2.1).strokePath();
      }
    }
    g.lineStyle(3, edge, 0.55).strokeRoundedRect(x, y, w, h, r);
  } else {
    g.fillStyle(body, a.shape === SuperShape.quake ? 0.3 : 0.5).fillRect(x, y, w, h);
    g.fillStyle(edge, 0.75);
    const tideAcross = a.shape === SuperShape.tide && (a.dir === 2 || a.dir === 6);
    if (a.shape === SuperShape.quake || (a.shape === SuperShape.beam && (a.dir === 0 || a.dir === 4)) || tideAcross) {
      torn(g, x, y, w, true, 1, frame);
      torn(g, x, y + h, w, true, -1, frame + 1);
    }
    if (a.shape === SuperShape.quake || (a.shape === SuperShape.beam && (a.dir === 2 || a.dir === 6)) || (a.shape === SuperShape.tide && !tideAcross)) {
      torn(g, x, y, h, false, 1, frame + 2);
      torn(g, x + w, y, h, false, -1, frame + 3);
    }
    if (a.shape === SuperShape.beam) {
      const across = a.dir === 0 || a.dir === 4;
      g.fillStyle(mix(color, BONE, 0.6), 0.55);
      if (across) g.fillRect(x, y + h * 0.4, w, h * 0.2);
      else g.fillRect(x + w * 0.4, y, w * 0.2, h);
    }
  }
  if (prefs.highContrast) g.lineStyle(4, 0xffffff, 0.95).strokeRect(x, y, w, h);
}

export function mountSuperAreaView(scene: Phaser.Scene, view: RenderView, prefs: () => SuperAreaPrefs): {
  consume(events: readonly SimEvent[]): void;
  frame(): void;
  destroy(): void;
} {
  const areas = createSuperAreas(view);
  let g: Phaser.GameObjects.Graphics | undefined;
  return {
    consume: (events) => { areas.consume(events); },
    frame(): void {
      const live = areas.areas();
      if (live.length === 0) {
        g?.clear();
        return;
      }
      g ??= scene.add.graphics().setDepth(DEPTH);
      g.clear();
      const p = prefs();
      for (const a of live) draw(g, a, p);
    },
    destroy(): void {
      g?.destroy();
      g = undefined;
    },
  };
}
