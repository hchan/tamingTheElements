import { type BoardElement, type BoardState } from '../../core';
import manifest from '../assets/manifest.generated.json';
import { BAND_COLORS, SIDE_COLORS, tokenScale, type DrawItem } from './board-draw';

/** What one board piece shows (view data only, no Phaser): the hero's installed portrait, or its short name in a colour that contrasts with the side colour when the art is missing. */
export interface PieceLabel {
  readonly pieceId: number;
  /** Centre of the cell. */
  readonly cx: number;
  readonly cy: number;
  readonly text: string;
  /** Texture key of the hero's installed portrait; absent when it has none. */
  readonly portrait?: string;
  readonly side: 0 | 1;
  /** CSS colour of the text. */
  readonly color: string;
  /** The hero's element: the token's corner mark, so it never rests on the ring colour alone. */
  readonly element: BoardElement;
  /** Element colour (0xRRGGBB). */
  readonly ring: number;
  /** Token diameter. */
  readonly size: number;
}

const SPRITES: Readonly<Record<string, { readonly url: string; readonly urlLarge?: string } | undefined>> = manifest.mapSprites;

/** The installed portrait of a hero (same texture key as the game's load list); `url` is under `assets/`. */
export function heroPortrait(heroId: string): { readonly key: string; readonly url: string } | undefined {
  const url = SPRITES[heroId]?.urlLarge;
  return url === undefined ? undefined : { key: `map:${heroId}Large`, url };
}

/** The letters a token shows: none when its portrait texture is there. */
export function tokenText(label: Pick<PieceLabel, 'portrait' | 'text'>, hasTexture: (key: string) => boolean): string {
  return label.portrait !== undefined && hasTexture(label.portrait) ? '' : label.text;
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

/** One label per piece item of the draw list; `selected` is the picked piece id, drawn larger. */
export function pieceLabels(items: readonly DrawItem[], pieces: BoardState['pieces'], selected = -1): PieceLabel[] {
  const out: PieceLabel[] = [];
  for (const it of items) {
    if (it.kind !== 'piece') continue;
    const p = pieces.find((q) => q.id === it.pieceId);
    if (p === undefined) continue;
    const portrait = heroPortrait(p.hero.id)?.key;
    out.push({
      pieceId: it.pieceId, cx: it.rect.x + it.rect.w / 2, cy: it.rect.y + it.rect.h / 2, side: it.side,
      text: heroAbbrev(p.hero.id), color: labelColor(it.side), element: p.hero.element, ring: elementRingColor(p.hero.element), size: Math.min(it.rect.w, it.rect.h) * 0.9 * tokenScale(it.side, it.pieceId === selected),
      ...(portrait === undefined ? {} : { portrait }),
    });
  }
  return out;
}
