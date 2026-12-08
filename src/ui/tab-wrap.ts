/** Tab wraps inside a screen: the last stop forward and the first stop backward never fall to the browser chrome or the BODY stop (idea b88, b104). */
const STOPS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]';

function reachable(el: HTMLElement, root: HTMLElement): boolean {
  if (Number(el.getAttribute('tabindex') ?? 0) < 0 || el.closest('[hidden], [inert]') !== null) return false;
  if ((el as HTMLButtonElement).disabled) return false;
  const closed = el.closest('details:not([open])');
  // A closed section only exposes its own summary.
  return closed === null || !root.contains(closed) || el.parentElement === closed && el.tagName === 'SUMMARY';
}

/** The tab stops under `root`, in DOM order (`selector` narrows them). */
export function tabStops(root: HTMLElement, selector: string = STOPS): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)].filter((el) => reachable(el, root));
}

/**
 * Wraps Tab and Shift+Tab inside the root returned by `getRoot` while the root is mounted. Returns the remover (call it on unmount).
 * Focus elsewhere (a dialog, a chat box outside the root) is left alone; focus on the BODY counts as lost and re-enters the root.
 */
export function installTabWrap(getRoot: () => HTMLElement | null, selector?: string): () => void {
  const onTab = (e: KeyboardEvent): void => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
    const root = getRoot();
    if (root === null || !root.isConnected) return;
    const stops = tabStops(root, selector);
    if (stops.length === 0) return;
    const active = document.activeElement;
    const inside = active instanceof HTMLElement && root.contains(active);
    if (!inside && active !== null && active !== document.body) return;
    const at = inside ? stops.indexOf(active) : -1;
    if (inside && at === -1) return; // a focused non-stop (a heading with tabindex=-1): the browser moves on from it
    const last = stops.length - 1;
    const target = e.shiftKey ? (at <= 0 ? stops[last] : null) : at === -1 || at === last ? stops[0] : null;
    if (!target) return;
    e.preventDefault();
    target.focus();
  };
  document.addEventListener('keydown', onTab);
  return () => { document.removeEventListener('keydown', onTab); };
}
