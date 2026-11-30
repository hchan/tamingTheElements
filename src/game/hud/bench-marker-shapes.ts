/**
 * Pure geometry of the bench support glyphs (heart, arrow, drop) for the Phaser drawing in `hud-portraits.ts`.
 * Points are offsets from the glyph centre, as flat x,y lists, scaled by the glyph radius. No Phaser, no DOM.
 */
import type { SupportKind, SupportMarker } from './bench-support-markers';

/** Unit-radius outline per shape (clockwise, y down). Fill these as one convex-ish polygon. */
const OUTLINES: Readonly<Record<SupportMarker['shape'], readonly number[]>> = {
  heart: [0, 0.9, -0.95, 0, -1, -0.45, -0.6, -0.9, 0, -0.5, 0.6, -0.9, 1, -0.45, 0.95, 0],
  arrow: [0, -1, 0.9, 0.1, 0.35, 0.1, 0.35, 0.9, -0.35, 0.9, -0.35, 0.1, -0.9, 0.1],
  drop: [0, -1, 0.7, 0.2, 0.75, 0.6, 0.35, 0.95, -0.35, 0.95, -0.75, 0.6, -0.7, 0.2],
};

export interface MarkerGlyph {
  readonly kind: SupportKind;
  /** Absolute x,y pairs of the outline. */
  readonly points: readonly number[];
  readonly alpha: number;
}

/**
 * Where each marker's glyph goes on a bench chip: a row along the chip's top edge, left to right in the model's order,
 * `radius` * 2.4 apart, each scaled by the marker's own scale and carrying its alpha.
 */
export function layoutMarkerGlyphs(markers: readonly SupportMarker[], chip: { x: number; y: number; size: number }, radius: number): MarkerGlyph[] {
  return markers.map((m, i) => {
    const cx = chip.x + radius * 1.4 + i * radius * 2.4;
    const cy = chip.y + radius * 1.4;
    const r = radius * m.scale;
    const pts: number[] = [];
    const o = OUTLINES[m.shape];
    for (let k = 0; k + 1 < o.length; k += 2) pts.push(cx + (o[k] ?? 0) * r, cy + (o[k + 1] ?? 0) * r);
    return { kind: m.kind, points: pts, alpha: m.alpha };
  });
}
