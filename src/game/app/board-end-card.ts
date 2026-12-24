import { NEXUS_HOLD_TURNS, sideHealth, type BoardState } from '../../core';
import { navigateHash } from '@ui/dom';
import { actionFromKey, actionFromPad } from './board-keys';
import { cardPanel, type BoardCardLayout } from './board-result-card';
import { sideDoes, sideName } from './board-lines';

/** The card at the end of a Board game: who won, why, and two choices. The player is side 0, the computer side 1. */
export interface BoardEndCard {
  /** Headline, reason, then the two choices with their key and pad names. */
  readonly lines: readonly string[];
  /** The same as one announcement. */
  readonly spoken: string;
}

const CARD_W = 420;
const CARD_H = 190;

function reason(state: BoardState): string {
  const { winner, endedBy } = state;
  const won = winner === 0;
  switch (endedBy) {
    case 'wipe':
      return won ? 'The computer has no heroes left.' : 'You have no heroes left.';
    case 'nexus':
      return `${sideName(won ? 0 : 1)} held the Nexus for ${String(NEXUS_HOLD_TURNS)} turns.`;
    case 'concede':
      return `${sideName(won ? 1 : 0)} gave up.`;
    default: {
      const [mine, theirs] = [Math.ceil(sideHealth(state, 0)), Math.ceil(sideHealth(state, 1))];
      if (winner === -1) return `Round limit: both teams have ${String(mine)} health in total.`;
      return won
        ? `Round limit: your team has more health in total, ${String(mine)} to ${String(theirs)}.`
        : `Round limit: the computer's team has more health in total, ${String(theirs)} to ${String(mine)}.`;
    }
  }
}

export function boardEndCard(state: BoardState): BoardEndCard {
  const headline = state.winner === -1 ? 'Draw' : sideDoes(state.winner, 'win');
  const why = reason(state);
  return {
    lines: [headline, why, 'Enter or A: new game', 'Escape or B: menu'],
    spoken: `Game over. ${headline}. ${why} Enter or A for a new game, Escape or B for the menu.`,
  };
}

/** Pure layout for a view of `width` x `height`; the scene draws it as it draws the fight card. */
export function boardEndLayout(card: BoardEndCard, width: number, height: number): BoardCardLayout {
  return cardPanel(CARD_W, CARD_H, width, height, card.lines);
}

/** What this frame's new key and pad presses choose on the end card; anything else chooses nothing. */
export function endChoice(keys: readonly string[], buttons: readonly number[]): 'new' | 'menu' | undefined {
  const actions = [...keys.map(actionFromKey), ...buttons.map(actionFromPad)];
  if (actions.includes('confirm')) return 'new';
  return actions.includes('cancel') ? 'menu' : undefined;
}

/** The seed of the game after the one with `seed`. */
export function newGameSeed(seed: number): number {
  return (seed + 1) >>> 0;
}

export function openMenu(): void {
  navigateHash('main');
}
