/** Menu keyboard support: Escape goes back, Space activates a focused link, new screens take focus. */

/** Screens opened from a page other than the main menu: Back and Escape return there. A typed address still goes to the main menu. */
const RETURNS_TO: Readonly<Partial<Record<string, readonly string[]>>> = {
  about: ['help'],
  storyMode: ['help'],
  keyBindings: ['help', 'settings'],
  // The viewer is opened from Settings, or with "Watch replay" on the results screen.
  replay: ['settings', 'victory'],
  // A hero drill is opened from a hero picker (World Tour, Versus); the lessons from Help or the main menu's new-player line.
  tutorial: ['tour', 'arcade', 'help', 'main'],
};
const openedFrom = new Map<string, string>();

/** The router reports every screen change. */
export function noteRouteChange(from: string, to: string): void {
  if (from === to) return;
  if (RETURNS_TO[to]?.includes(from) === true) openedFrom.set(to, from);
  else openedFrom.delete(to);
}

/** The route `route` was opened from, when it is one it returns to; else `fallback` (a typed address). */
export function returnRoute(route: string, fallback: string): string {
  return openedFrom.get(route) ?? fallback;
}

/** Where a screen's Back link points: `backHash`, or the main menu for a screen with no Escape target. */
export function backTarget(route: string): string {
  return backHash(route) ?? '#main';
}

/**
 * Route name to the hash Escape returns to, or null where Escape does nothing (main, and the battle hosts, which pause instead).
 * Placeholder sub-screens and the results screens leave to the main menu like every other sub-screen.
 * `arcade` hosts its own battle, so it handles Escape itself (on its fighter picker and results); `tutorial` (Practice) leaves for `returnRoute` itself.
 */
export function backHash(route: string): string | null {
  switch (route) {
    case 'main':
    case 'loading':
    case 'arcade':
    case 'tour':
    case 'tutorial':
      return null;
    case 'training':
      return '#help';
    case 'character':
      return '#garrison';
    case 'guide':
    case 'wiki':
      return '#help';
    default:
      return `#${returnRoute(route, 'main')}`;
  }
}

/** Elements where Escape must keep its normal meaning (a select closes its list, a textarea is text entry). */
const TEXT_TARGETS = new Set(['TEXTAREA', 'SELECT']);

/** Input types that take typed text; radios, checkboxes, sliders and buttons are not text entry, so Escape goes back there. */
const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']);
const isTextEntry = (t: HTMLElement | null): boolean => {
  if (t === null) return false;
  if (t.tagName === 'INPUT') return TEXT_INPUT_TYPES.has((t as HTMLInputElement).type.toLowerCase());
  // A contenteditable element takes typed text; also read the attribute because some DOMs do not implement isContentEditable.
  const ce = t.getAttribute('contenteditable');
  return t.isContentEditable || (ce !== null && ce !== 'false');
};

interface KeyLike {
  readonly key: string;
  readonly defaultPrevented: boolean;
  readonly targetTag: string;
  readonly targetIsTextInput: boolean;
}

/** True when Escape should navigate back (not inside a text field, not already handled by a dialog). */
export function shouldGoBack(e: KeyLike): boolean {
  return e.key === 'Escape' && !e.defaultPrevented && !TEXT_TARGETS.has(e.targetTag) && !e.targetIsTextInput;
}

/** Links activate on Enter natively; this makes Space work too, like a button. */
export function shouldClickLinkOnSpace(e: { key: string; defaultPrevented: boolean; targetTag: string; hasHref: boolean }): boolean {
  return (e.key === ' ' || e.key === 'Spacebar') && !e.defaultPrevented && e.targetTag === 'A' && e.hasHref;
}

/** Moves focus to the screen heading so keyboard and screen-reader users start at the top of the new screen. */
export function focusHeading(root: ParentNode): void {
  const h = root.querySelector<HTMLElement>('h1');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

/**
 * Who handles Escape on a route: the menu keys here (`router`), the route's own screen (`self`: arcade's fighter picker and the
 * tour go to the main menu themselves, key-binding capture and pad capture swallow it while listening, the pause dialog owns it
 * in battle), or nobody (`none`: the main menu).
 */
export type EscapeOwner = 'router' | 'self' | 'none';
export function escapeOwner(route: string): EscapeOwner {
  if (route === 'main' || route === 'loading') return 'none';
  return backHash(route) === null ? 'self' : 'router';
}

/** Installs the document-level handlers; returns a function that removes them. */
export function installMenuKeys(doc: Document, currentRoute: () => string, navigate: (hash: string) => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    const tag = t?.tagName ?? '';
    // The browser clicks a focused button or link on each repeat of a held Enter, and a press often hands the focus to the next one.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && t?.closest('button, a[href]')) e.preventDefault();
    if (shouldClickLinkOnSpace({ key: e.key, defaultPrevented: e.defaultPrevented, targetTag: tag, hasHref: t?.hasAttribute('href') === true })) {
      e.preventDefault();
      if (!e.repeat) t?.click();
      return;
    }
    const back = backHash(currentRoute());
    if (back === null) return;
    if (doc.querySelector('#pauseOverlay:not([hidden])')) return;
    // Training hosts a live fight: while its pause dialog is mounted (still hidden), Escape is the dialog's, to pause.
    if (currentRoute() === 'training' && doc.querySelector('#pauseOverlay')) return;
    if (shouldGoBack({ key: e.key, defaultPrevented: e.defaultPrevented, targetTag: tag, targetIsTextInput: isTextEntry(t) })) {
      e.preventDefault();
      if (!e.repeat) navigate(back);
    }
  };
  doc.addEventListener('keydown', onKey);
  return () => {
    doc.removeEventListener('keydown', onKey);
  };
}
