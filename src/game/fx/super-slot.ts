import { LANDSCAPE_WINDOW, BAND_K, bandExt, type BandSlot, type BandWindow, type Rect, type Span } from './super-band';
import { portraitSide } from './super-layout';

/** Band row and scale choice of the super cinematic (pure, split out of super-view.ts). */

function better(a: BandSlot, b: BandSlot, high: number): boolean {
  if (a.cost !== b.cost) return a.cost < b.cost;
  if ((a.side !== 0) !== (b.side !== 0)) return a.side !== 0;
  if (a.k !== b.k) return a.k > b.k;
  const da = Math.abs(a.y - high);
  const db = Math.abs(b.y - high);
  return da !== db ? da < db : a.y < b.y;
}

/**
 * Chooses the band row and scale: the least weighted overlap with the fighters' swept spans (0 = every fighter clear), then a
 * portrait that fits (not hidden), then the biggest band, then the row nearest the preferred one.
 */
export function superBandSlot(spans: readonly Span[], avoid: readonly Rect[], casterSide: -1 | 1, win: BandWindow = LANDSCAPE_WINDOW): BandSlot {
  let best: BandSlot | undefined;
  for (const k of win.scales ?? BAND_K) {
    const ext = bandExt(k);
    for (let y = win.top + Math.ceil(ext); y + ext <= win.bottom; y++) {
      let cost = 0;
      for (const s of spans) cost += s.w * Math.max(0, Math.min(y + ext, s.bottom) - Math.max(y - ext, s.top));
      if (best && cost > best.cost) continue;
      const cand: BandSlot = { y, k, ext, cost, side: portraitSide(casterSide, y, k, avoid) };
      if (!best || better(cand, best, win.high)) best = cand;
    }
  }
  return best ?? { y: win.high, k: 1, ext: bandExt(1), cost: 0, side: casterSide };
}
