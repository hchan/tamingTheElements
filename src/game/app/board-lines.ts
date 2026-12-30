import { NEXUS_HOLD_TURNS, type BoardBand, type BoardElement, type EndedBy } from '../../core';
import { cap, plural } from '../platform/text';

/** Board events that get a live-region announcer line (docs/design/archon-board.md slice D). */
export type BoardLineEvent =
  | { readonly kind: 'cursor'; readonly band: BoardBand; readonly hero?: string; readonly health?: number; readonly theirs?: boolean }
  | { readonly kind: 'selected'; readonly hero: string; readonly targets: number }
  | { readonly kind: 'unselected'; readonly hero: string }
  | { readonly kind: 'step'; readonly hero: string; readonly band: BoardBand }
  | { readonly kind: 'contest'; readonly attacker: string; readonly defender: string; readonly band: BoardBand }
  | { readonly kind: 'reach'; readonly hero: string; readonly squares: number; readonly contests: number }
  | { readonly kind: 'pass' }
  | { readonly kind: 'nexus-hold'; readonly turns: number; readonly by?: 0 | 1 }
  | { readonly kind: 'no-move'; readonly hero?: string; readonly theirs?: boolean }
  | { readonly kind: 'power-point'; readonly element: BoardElement; readonly hero: string }
  | { readonly kind: 'tie' }
  | { readonly kind: 'fight-won'; readonly winner: string; readonly loser: string; readonly health: number }
  | { readonly kind: 'resumed'; readonly round: number; readonly yours: boolean }
  | { readonly kind: 'concede'; readonly side: 0 | 1 }
  | { readonly kind: 'concede-ask'; readonly by: 'Backspace' | 'Select' }
  | { readonly kind: 'concede-drop' }
  | { readonly kind: 'win'; readonly endedBy: EndedBy; readonly winner: 0 | 1 };

/** Who a side is, wherever the Board names one: the player is side 0, the computer side 1 (the Board has no two-person game). */
export function sideName(side: 0 | 1): 'You' | 'The computer' {
  return side === 0 ? 'You' : 'The computer';
}

/** "You win" or "The computer wins": `verb` is the plain form, which takes an s after "The computer". */
export function sideDoes(side: 0 | 1, verb: 'win' | 'concede' | 'hold'): string {
  return `${sideName(side)} ${verb}${side === 0 ? '' : 's'}`;
}

function heroName(id: string): string {
  return cap(id);
}

function bandName(band: BoardBand): string {
  return band === 'void' ? 'the Nexus' : `${band} square`;
}

/** True for a line that reports a move. Each one is a new move, even when the words repeat (same hero, same kind of square). */
export function isBoardMoveLine(text: string): boolean {
  return / moves to (?:the Nexus|\w+ square)\./.test(text);
}

/** One short player-facing sentence for a board event; pure, always ends with a period. */
export function boardLine(e: BoardLineEvent): string {
  switch (e.kind) {
    case 'cursor':
      return e.hero === undefined
        ? `${cap(bandName(e.band))}, empty.`
        : `${cap(bandName(e.band))}, ${e.theirs === true ? "computer's " : ''}${heroName(e.hero)}, ${String(e.health ?? 0)} health.`;
    case 'selected':
      return `${heroName(e.hero)} selected, ${plural(e.targets, 'target')}.`;
    case 'unselected':
      return `${heroName(e.hero)} no longer selected.`;
    case 'step':
      return `${heroName(e.hero)} moves to ${bandName(e.band)}.`;
    case 'contest':
      return `${heroName(e.attacker)} attacks ${heroName(e.defender)} on ${bandName(e.band)}.`;
    case 'reach':
      if (e.squares === 0) return `${heroName(e.hero)} has nowhere to go.`;
      return e.contests === 0
        ? `${heroName(e.hero)} can reach ${plural(e.squares, 'square')}.`
        : `${heroName(e.hero)} can reach ${plural(e.squares, 'square')}, ${String(e.contests)} with a fight.`;
    case 'pass':
      return 'Turn passed.';
    case 'nexus-hold': {
      const count = `${plural(e.turns, 'turn')} of ${String(NEXUS_HOLD_TURNS)}`;
      return e.by === undefined ? `Nexus held for ${count}.` : `${sideName(e.by)} ${e.by === 0 ? 'have' : 'has'} held the Nexus for ${count}.`;
    }
    case 'no-move':
      if (e.hero !== undefined) return `${heroName(e.hero)} cannot move there.`;
      return e.theirs === true ? 'That is a computer hero.' : 'No hero here.';
    case 'power-point': {
      const held = `${heroName(e.hero)} holds ${e.element === 'air' || e.element === 'earth' ? 'an' : 'a'} ${e.element} power point`;
      return e.element === 'fire' || e.element === 'air' ? `${held}, plus 1 reach.` : `${held} and heals.`;
    }
    case 'concede':
      return `${sideDoes(e.side, 'concede')}, ${sideDoes(e.side === 0 ? 1 : 0, 'win').toLowerCase()}.`;
    case 'concede-ask':
      return `Press ${e.by} again to give up.`;
    case 'concede-drop':
      return 'Give up cancelled.';
    case 'tie':
      return 'Draw at the round limit, both teams have equal total health.';
    case 'fight-won':
      return `${heroName(e.winner)} beats ${heroName(e.loser)}, ${String(Math.ceil(e.health))} health left.`;
    case 'resumed':
      return `Game resumed, round ${String(e.round)}. ${e.yours ? 'Your' : "The computer's"} turn.`;
    case 'win': {
      const wins = sideDoes(e.winner, 'win');
      if (e.endedBy === 'wipe') return `${wins} by wiping out the other team.`;
      if (e.endedBy === 'nexus') return `${wins} by holding the Nexus.`;
      if (e.endedBy === 'concede') return `${wins} by concession.`;
      return `${wins} at the round limit.`;
    }
  }
}
