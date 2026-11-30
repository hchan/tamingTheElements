// SFII-style tie rule: a drawn single-player match goes to the CPU. Pure, app layer only (the sim still reports -1).
/** Single-player World Tour battle, practice, or Versus (two humans or local versus). */
export type OutcomeMode = 'battle' | 'practice' | 'versus';

/** Winner as the arena reports it: 0 = player team, 1 = enemy team, -1 = nobody. */
export function matchOutcome(rawWinner: number, mode: OutcomeMode): number {
  return rawWinner === -1 && mode === 'battle' ? 1 : rawWinner;
}
