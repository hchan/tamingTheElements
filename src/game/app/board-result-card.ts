import type { BoardBand } from '../../core';
import { cap } from '../platform/text';
import { GAVE_UP_LINE } from './gave-up-note';

const DRAW_KEEPS_LINE = 'The fight was a draw, so the defender keeps the square.';

/** What the caller reads from the run around `finishFight` (docs/design/archon-board.md slice E). */
export interface BoardFightOutcome {
  readonly attackerHero: string;
  readonly defenderHero: string;
  readonly attackerSide: 0 | 1;
  readonly attackerWins: boolean;
  /** Board health after the move, not the Arena's (the loser's is 0). */
  readonly attackerHp: number;
  readonly defenderHp: number;
  readonly band: BoardBand;
  /** The computer conceded the contest. */
  readonly gaveUp?: boolean;
  /** The fight had no winner: the defender keeps the square. */
  readonly drawn?: boolean;
}

interface BoardResultSide {
  readonly hero: string;
  readonly side: 0 | 1;
  readonly hp: number;
}

interface BoardResultCard {
  readonly winner: BoardResultSide;
  readonly loser: BoardResultSide;
  readonly band: BoardBand;
  /** Stage label: the band's own stage, or the Nexus Void fight. */
  readonly stage: string;
  /** Health the winner has left. */
  readonly hpLeft: number;
  readonly headline: string;
  readonly gaveUp?: boolean;
  readonly drawn?: boolean;
}

function stageName(band: BoardBand): string {
  return band === 'void' ? 'Nexus Void' : `${cap(band)} stage`;
}

/** Pure model of the result card shown on the board after a fight (a fight always has a winner, also one that ends the game on the round limit); no Phaser, no DOM. */
export function boardResultCard(f: BoardFightOutcome): BoardResultCard {
  const attacker: BoardResultSide = { hero: f.attackerHero, side: f.attackerSide, hp: f.attackerHp };
  const defender: BoardResultSide = { hero: f.defenderHero, side: f.attackerSide === 0 ? 1 : 0, hp: f.defenderHp };
  const [winner, loser] = f.attackerWins ? [attacker, defender] : [defender, attacker];
  const stage = stageName(f.band);
  return { winner, loser, band: f.band, stage, hpLeft: winner.hp, headline: `${cap(winner.hero)} wins on ${stage}`, ...(f.gaveUp ? { gaveUp: true } : {}), ...(f.drawn ? { drawn: true } : {}) };
}

/** Why the winner won, when the player saw no knockout by them; said on the card and aloud. */
export function resultReason(card: BoardResultCard): string | undefined {
  if (card.gaveUp) return GAVE_UP_LINE;
  return card.drawn ? DRAW_KEEPS_LINE : undefined;
}

export interface BoardCardLayout {
  /** Panel rectangle in screen pixels, centred in the view. */
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** Panel fill colour. */
  readonly color: number;
  /** Text lines, top to bottom. */
  readonly lines: readonly string[];
}

/** The panel as tall as its drawn text plus `pad` above and below, on the same centre, so no empty strip is left under the text. */
export function fitCard(rect: BoardCardLayout['rect'], textHeight: number, pad: number): BoardCardLayout['rect'] {
  const h = Math.ceil(textHeight + 2 * pad);
  return { ...rect, y: Math.floor(rect.y + (rect.h - h) / 2), h };
}

/** A centred panel of at most `maxW` x `maxH` in a view of `width` x `height`; the fight card and the end card share it. */
export function cardPanel(maxW: number, maxH: number, width: number, height: number, lines: readonly string[]): BoardCardLayout {
  const w = Math.min(maxW, width);
  const h = Math.min(maxH, height);
  return { rect: { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h }, color: 0x101820, lines };
}

const CARD_W = 420;
const CARD_H = 150;

/** Pure layout and text of the result card for a view of `width` x `height`; the scene only draws it. */
export function boardCardLayout(card: BoardResultCard, width: number, height: number, pad = false): BoardCardLayout {
  const out = `${cap(card.loser.hero)} is out. ${cap(card.winner.hero)} has ${String(Math.ceil(card.hpLeft))} health left`;
  const why = resultReason(card);
  return cardPanel(CARD_W, CARD_H, width, height, [card.headline, ...(why === undefined ? [] : [why]), out, pad ? 'Press A to continue' : 'Press any key']);
}
