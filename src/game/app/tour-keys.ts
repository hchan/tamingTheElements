/** The Tour route's splash length and Escape key listener, split from `tour.ts` for file-size headroom. */
/** How long the versus splash stays before the match starts. */
export const SPLASH_MS = 1200;

/** Escape goes back on every card: from Challenges to the card under it, else to the menu (the route has no backHash: the battle lives here too). A select keeps it. In a battle or a Bonus Stage Escape pauses, so it does nothing there. */
export function listenEscape(navigate: (route: string) => void, inBattle: () => boolean): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented && !inBattle() && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault();
      if (e.repeat) return; // a held key goes back one step, not on to the menu
      // Challenges opens over another card: Escape goes back to that card, as its Back button does.
      const back = document.getElementById('tourChallengesBack');
      if (back) back.click();
      else navigate('main');
    }
  };
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('keydown', onKey);
  };
}
