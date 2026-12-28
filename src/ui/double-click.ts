/**
 * The second half of a double-click belongs to what the first half pressed, never to what has appeared under the pointer since:
 * a result card's Continue, another screen's button, a hero tile.
 */
function pressed(t: EventTarget | null): EventTarget | null {
  const el = t as Element | null;
  // A label and its control are one press.
  const label = el?.closest('label');
  return label?.control ?? el?.closest('button, a, summary, select, input, textarea') ?? el;
}

/** Installs the document-level guard; returns a function that removes it. A key or a pad press has no click count and passes. */
export function installDoubleClickGuard(doc: Document): () => void {
  let first: EventTarget | null = null;
  const onClick = (e: MouseEvent): void => {
    if (e.detail === 1) first = pressed(e.target);
    else if (e.detail > 1 && pressed(e.target) !== first) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  doc.addEventListener('click', onClick, true);
  return () => {
    doc.removeEventListener('click', onClick, true);
  };
}
