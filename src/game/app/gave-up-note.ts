import { announceLater, statusEl } from '@ui/dom';

/**
 * A computer that gives up stops the fight at once, so wherever that win is reported says why (a bare win looks like a fault).
 * True for one foe and for a whole team.
 */
export const GAVE_UP_LINE = 'The computer gave up.';
/** Survival goes straight on to the next fight, so there the line is about the one before. */
const LAST_ROUND_LINE = 'The computer gave up the last round.';
const LAST_ROUND_MS = 5000;

/** The line on a dark plate, filled a moment later so a screen reader reads it. A `div`: the stage card moves its `p`s. */
function note(text: string): HTMLElement {
  const n = statusEl('div', 'gaveUpNote');
  Object.assign(n.style, {
    alignSelf: 'center',
    width: 'fit-content',
    margin: '0.3em auto',
    padding: '4px 12px',
    borderRadius: '6px',
    background: 'rgb(10 10 16 / 0.82)',
    color: '#ece6d6',
    fontWeight: '600',
  });
  announceLater(n, text);
  return n;
}

/** Puts the line under the view's heading (at the top of a view without one). */
export function showGaveUp(view: HTMLElement | undefined): void {
  const n = note(GAVE_UP_LINE);
  const heading = view?.querySelector('h1');
  if (heading) heading.after(n);
  else view?.prepend(n);
}

/** Over the next fight, clear of the action bar; it takes itself away. */
export function showGaveUpLastRound(host: HTMLElement): void {
  const n = note(LAST_ROUND_LINE);
  Object.assign(n.style, { position: 'absolute', right: '8px', bottom: '8px', margin: '0', zIndex: '4', pointerEvents: 'none' });
  host.append(n);
  setTimeout(() => { n.remove(); }, LAST_ROUND_MS);
}

/** The note beside a challenge result, led by the line when the computer gave up. */
export const gaveUpFirst = (gaveUp: boolean | undefined, rest: string | undefined): string | undefined =>
  gaveUp ? [GAVE_UP_LINE, rest].filter(Boolean).join(' ') : rest;
