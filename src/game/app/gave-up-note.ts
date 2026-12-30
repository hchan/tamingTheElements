import { announceLater, statusEl } from '@ui/dom';
import type { ArcadeResult } from './arcade-setup';

/**
 * A computer that gives up stops the fight at once, so wherever that win is reported says why (a bare win looks like a fault).
 * True for one foe and for a whole team.
 */
export const GAVE_UP_LINE = 'The computer gave up.';
/** A draw against the computer is stored as a defeat, so the result says so. */
const DRAW_LINE = 'The fight was a draw, and a draw counts as a defeat.';

type Ended = Pick<ArcadeResult, 'outcome' | 'gaveUp'>;
/** Why the result reads as it does, when the fight alone does not show it. */
const reasonLine = (r: Ended): string | undefined => (r.gaveUp ? GAVE_UP_LINE : r.outcome === 'draw' ? DRAW_LINE : undefined);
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

/** Under the view's heading (at the top of a view without one). */
function underHeading(view: HTMLElement | undefined, text: string): void {
  if (view?.querySelector('.gaveUpNote')) return; // a drawn tour card already says it
  const n = note(text);
  const heading = view?.querySelector('h1');
  if (heading) heading.after(n);
  else view?.prepend(n);
}

/** Says on a Versus result that the computer gave up (a draw there is its own title, not a defeat). */
export const showGaveUp = (view: HTMLElement | undefined): void => { underHeading(view, GAVE_UP_LINE); };

/** On a World Tour result: the reason, if there is one. */
export function showReason(view: HTMLElement | undefined, r: Ended): void {
  const line = reasonLine(r);
  if (line) underHeading(view, line);
}

/** Over the next fight, clear of the action bar; it takes itself away. */
export function showGaveUpLastRound(host: HTMLElement): void {
  const n = note(LAST_ROUND_LINE);
  Object.assign(n.style, { position: 'absolute', right: '8px', bottom: '8px', margin: '0', zIndex: '4', pointerEvents: 'none' });
  host.append(n);
  setTimeout(() => { n.remove(); }, LAST_ROUND_MS);
}

/** The note beside a challenge result, led by the reason when there is one. */
export const reasonFirst = (r: Ended, rest: string | undefined): string | undefined => {
  const line = reasonLine(r);
  return line ? [line, rest].filter(Boolean).join(' ') : rest;
};
