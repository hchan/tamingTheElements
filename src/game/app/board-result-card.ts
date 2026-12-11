import type { BoardBand } from '../../core';
import { boardLine, type BoardLineEvent } from './board-lines';

/** What the caller reads from the run around `finishFight` (docs/design/archon-board.md slice E). */
export interface BoardFightOutcome {
  readonly attackerHero: string;
  readonly defenderHero: string;
  readonly attackerSide: 0 | 1;
  readonly attackerWins: boolean;
  readonly attackerHp: number;
  readonly defenderHp: number;
  readonly band: BoardBand;
}

export interface BoardResultSide {
  readonly hero: string;
  readonly side: 0 | 1;
  readonly hp: number;
}

export interface BoardResultCard {
  /** Winner of the fight; `null` for a draw at the round limit. */
  readonly winner: BoardResultSide | null;
  readonly loser: BoardResultSide | null;
  /** Both sides in attacker, defender order (what a draw shows). */
  readonly attacker: BoardResultSide;
  readonly defender: BoardResultSide;
  readonly band: BoardBand;
  /** Stage label: the band's own stage, or the Nexus Void fight. */
  readonly stage: string;
  /** Health the winner has left; 0 for a draw. */
  readonly hpLeft: number;
  readonly headline: string;
  /** The announcer line for the event, from board-lines. */
  readonly line: string;
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function stageName(band: BoardBand): string {
  return band === 'void' ? 'Nexus Void' : `${capital(band)} stage`;
}

/** Pure model of the result card shown on the board after a fight; no Phaser, no DOM. */
export function boardResultCard(event: BoardLineEvent, f: BoardFightOutcome): BoardResultCard {
  const otherSide: 0 | 1 = f.attackerSide === 0 ? 1 : 0;
  const attacker: BoardResultSide = { hero: f.attackerHero, side: f.attackerSide, hp: f.attackerHp };
  const defender: BoardResultSide = { hero: f.defenderHero, side: otherSide, hp: f.defenderHp };
  const draw = event.kind === 'tie';
  const winner = draw ? null : f.attackerWins ? attacker : defender;
  const loser = draw ? null : f.attackerWins ? defender : attacker;
  const stage = stageName(f.band);
  return {
    winner,
    loser,
    attacker,
    defender,
    band: f.band,
    stage,
    hpLeft: winner?.hp ?? 0,
    headline: winner ? `${capital(winner.hero)} wins on ${stage}` : `Draw on ${stage}`,
    line: boardLine(event),
  };
}
