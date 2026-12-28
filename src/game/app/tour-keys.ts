/** The Tour route's splash length and Escape key listener, split from `tour.ts` for file-size headroom. */
/** How long the versus splash stays before the match starts. */
export const SPLASH_MS = 1200;

/** Escape goes back to the menu on every card (the route has no backHash: the battle lives here too), but a select keeps it. In a battle or a Bonus Stage Escape pauses, so it does nothing there. */
export function listenEscape(navigate: (route: string) => void, inBattle: () => boolean): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented && !inBattle() && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault();
      navigate('main');
    }
  };
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('keydown', onKey);
  };
}
