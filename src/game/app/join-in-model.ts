import type { CharacterId } from '@core/index';

/**
 * Join-in (Versus): while one player fights the AI, a second player can press their join key and take over the AI's side.
 * Pure model, no DOM, no Phaser, no sim state: the screen feeds it events and reads the next state. The swap itself (the
 * AI's side becomes human-driven, `ArcadePick.local`) is the caller's.
 */
export type JoinInPhase = 'closed' | 'open' | 'picking' | 'joined';

export interface JoinInState {
  readonly phase: JoinInPhase;
  /** Player 2's chosen hero while picking, kept on joined; null before a pick. */
  readonly hero: CharacterId | null;
}

export type JoinInEvent =
  | { readonly type: 'fightStart'; readonly vsAi: boolean }
  | { readonly type: 'press' }
  | { readonly type: 'pick'; readonly hero: CharacterId }
  | { readonly type: 'confirm' }
  | { readonly type: 'cancel' }
  | { readonly type: 'fightEnd' };

export const JOIN_IN_START: JoinInState = { phase: 'closed', hero: null };

/** The prompt shown to a second player, or '' when nothing is offered. Plain words only (no Classic, Arcade, ruleset, capture). */
export const joinInPrompt = (s: JoinInState): string =>
  s.phase === 'open' ? 'Press to join in' : s.phase === 'picking' ? 'Pick your hero' : '';

/** A join is only offered in a fight against the AI; once joined, the fight is a duel and cannot be joined again. */
export const joinInStep = (s: JoinInState, e: JoinInEvent): JoinInState => {
  switch (e.type) {
    case 'fightStart':
      return e.vsAi ? { phase: 'open', hero: null } : JOIN_IN_START;
    case 'press':
      return s.phase === 'open' ? { phase: 'picking', hero: null } : s;
    case 'pick':
      return s.phase === 'picking' ? { phase: 'picking', hero: e.hero } : s;
    case 'confirm':
      return s.phase === 'picking' && s.hero !== null ? { phase: 'joined', hero: s.hero } : s;
    case 'cancel':
      return s.phase === 'picking' ? { phase: 'open', hero: null } : s;
    case 'fightEnd':
      return JOIN_IN_START;
  }
};

/** The hero Player 2 takes, only once joined. */
export const joinedHero = (s: JoinInState): CharacterId | null => (s.phase === 'joined' ? s.hero : null);
