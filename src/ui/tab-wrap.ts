/** Tab wraps inside a screen: the last stop forward and the first stop backward never fall to the browser chrome or the BODY stop (idea b88, b104). */
const STOPS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]';

/** Not hidden by CSS. */
function shown(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === 'function') return el.checkVisibility();
  // Safari before 17.4 has no checkVisibility: read the styles.
  if (getComputedStyle(el).visibility === 'hidden') return false;
  for (let node: HTMLElement | null = el; node; node = node.parentElement) if (getComputedStyle(node).display === 'none') return false;
  return true;
}

function reachable(el: HTMLElement, root: HTMLElement): boolean {
  if (Number(el.getAttribute('tabindex') ?? 0) < 0 || el.closest('[hidden], [inert]') !== null) return false;
  if (!shown(el)) return false;
  if ((el as HTMLButtonElement).disabled || el.closest('fieldset[disabled]') !== null) return false;
  // A closed section only exposes its own summary, and nothing when it is itself inside a closed one.
  for (let closed = el.closest('details:not([open])'); closed && root.contains(closed); closed = closed.parentElement?.closest('details:not([open])') ?? null) {
    if (el.parentElement !== closed || el.tagName !== 'SUMMARY') return false;
  }
  return true;
}

/** The tab stops under `root`, in DOM order (`selector` narrows them). */
export function tabStops(root: HTMLElement, selector: string = STOPS): HTMLElement[] {
  const found = [...root.querySelectorAll<HTMLElement>(selector)].filter((el) => reachable(el, root));
  // Browsers stop on one radio per named group: the checked one, else the first.
  const groups = new Map<string, HTMLInputElement>();
  const key = (el: HTMLInputElement): string => `${el.form?.id ?? ''}\u0000${el.name}`;
  for (const el of found) {
    if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || el.name === '') continue;
    const cur = groups.get(key(el));
    if (cur === undefined || (el.checked && !cur.checked)) groups.set(key(el), el);
  }
  return found.filter((el) => !(el instanceof HTMLInputElement && el.type === 'radio' && el.name !== '') || groups.get(key(el)) === el);
}

/**
 * Wraps Tab and Shift+Tab inside the root returned by `getRoot` while the root is mounted. Returns the remover (call it on unmount).
 * Focus elsewhere (a dialog, a chat box outside the root) is left alone; focus on the BODY counts as lost and re-enters the root.
 */
export function installTabWrap(getRoot: () => HTMLElement | null, selector?: string): () => void {
  const onTab = (e: KeyboardEvent): void => {
    // Prevented already: the fight took this Tab as Run.
    if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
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
