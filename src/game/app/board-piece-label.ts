import { type BoardElement, type BoardState } from '../../core';
import { BAND_COLORS, SIDE_COLORS, type DrawItem } from './board-draw';

/** What one board piece shows (view data only, no Phaser): the hero's short name centred on the disc, in a colour that contrasts with the side colour, and the element ring colour. */
export interface PieceLabel {
  readonly pieceId: number;
  /** Centre of the cell. */
  readonly cx: number;
  readonly cy: number;
  readonly text: string;
  /** CSS colour of the text. */
  readonly color: string;
  /** Element ring colour (0xRRGGBB). */
  readonly ring: number;
  /** Ring diameter: the disc's inner edge. */
  readonly size: number;
}

const LIGHT = '#f2e6c8';
const DARK = '#24202c';

/** Three upper-case letters of the hero id; unique across the 24 board heroes (tested). */
export function heroAbbrev(heroId: string): string {
  return heroId.slice(0, 3).toUpperCase();
}

/** Text colour that contrasts with the side's disc: dark on the light side, light on the dark side. */
export function labelColor(side: 0 | 1): string {
  return SIDE_COLORS[side] === 0xf2e6c8 ? DARK : LIGHT;
}

export function elementRingColor(element: BoardElement): number {
  return BAND_COLORS[element];
}

/** One label per piece item of the draw list. */
export function pieceLabels(items: readonly DrawItem[], pieces: BoardState['pieces']): PieceLabel[] {
  const out: PieceLabel[] = [];
  for (const it of items) {
    if (it.kind !== 'piece') continue;
    const p = pieces.find((q) => q.id === it.pieceId);
    if (p === undefined) continue;
    out.push({
      pieceId: it.pieceId, cx: it.rect.x + it.rect.w / 2, cy: it.rect.y + it.rect.h / 2,
      text: heroAbbrev(p.hero.id), color: labelColor(it.side), ring: elementRingColor(p.hero.element), size: Math.min(it.rect.w, it.rect.h) * 0.68,
    });
  }
  return out;
}
