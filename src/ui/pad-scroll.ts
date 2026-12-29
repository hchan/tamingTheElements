/** The d-pad and stick on a page longer than the window: a pad has no scroll of its own, so Up and Down must show the text too. */

/** The most one press scrolls, as a share of the window: less than a whole one, so a line or two stays on screen to read on from. */
const STEP = 0.75;

/**
 * Scrolls the page towards `by` and returns true when moving to `next` (undefined: none that way) would jump past text or stop
 * short of the end. False once `next` is near enough, or the page has no more to show: then focus moves as usual.
 */
export function scrollFirst(doc: Document, next: HTMLElement | undefined, by: 1 | -1): boolean {
  const view = doc.defaultView;
  if (!view) return false;
  const height = view.innerHeight;
  const left = by > 0 ? doc.documentElement.scrollHeight - height - view.scrollY : view.scrollY;
  if (left < 1) return false;
  if (next) {
    const box = next.getBoundingClientRect();
    if ((by > 0 ? box.bottom - height : -box.top) <= height * STEP) return false;
  }
  view.scrollBy(0, by * Math.min(left, height * STEP));
  return true;
}
