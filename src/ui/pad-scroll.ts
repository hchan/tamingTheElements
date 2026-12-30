/** The d-pad and stick on a page longer than the window: a pad has no scroll of its own, so Up and Down must show the text too. */

/** The most one press scrolls, as a share of what is on screen: less than all of it, so a line or two stays to read on from. */
const STEP = 0.75;

/** Whether `next` lies `far` enough past the edge that moving to it would skip text. */
const skips = (far: number, height: number): boolean => far > height * STEP;

/** A box that scrolls by itself inside the page (About's text, the Settings form), where the window has nothing to scroll. */
function scrollBox(doc: Document, next: HTMLElement | undefined, by: 1 | -1): boolean {
  const view = doc.defaultView;
  if (!view) return false;
  for (const box of doc.body.querySelectorAll<HTMLElement>('*')) {
    const height = box.clientHeight;
    const left = by > 0 ? box.scrollHeight - height - box.scrollTop : box.scrollTop;
    // Under 2: a zoomed window can leave a fraction that no scroll removes.
    if (height < 1 || left < 2 || !/^(auto|scroll)$/.test(view.getComputedStyle(box).overflowY)) continue;
    if (next && box.contains(next)) {
      const to = next.getBoundingClientRect();
      const edge = box.getBoundingClientRect();
      if (!skips(by > 0 ? to.bottom - edge.bottom : edge.top - to.top, height)) continue;
    } else if (next) {
      // A control on the near side of the box: the press is not leaving past it.
      const side = by > 0 ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
      if ((box.compareDocumentPosition(next) & side) !== 0) continue;
    }
    box.scrollTop += by * Math.min(left, height * STEP);
    return true;
  }
  return false;
}

/**
 * Scrolls the page, or a box in it, towards `by` and returns true when moving to `next` (undefined: none that way) would jump
 * past text or stop short of the end. False once `next` is near enough, or there is no more to show: then focus moves as usual.
 */
export function scrollFirst(doc: Document, next: HTMLElement | undefined, by: 1 | -1): boolean {
  const view = doc.defaultView;
  if (!view) return false;
  const height = view.innerHeight;
  const left = by > 0 ? doc.documentElement.scrollHeight - height - view.scrollY : view.scrollY;
  const box = next?.getBoundingClientRect();
  if (left >= 1 && (!box || skips(by > 0 ? box.bottom - height : -box.top, height))) {
    view.scrollBy(0, by * Math.min(left, height * STEP));
    return true;
  }
  return scrollBox(doc, next, by);
}
