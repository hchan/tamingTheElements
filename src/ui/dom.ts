/** Create an element with optional class and text; text is set via textContent, never innerHTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** An `el` that is a polite live region (role=status). */
export function statusEl<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = el(tag, className);
  node.setAttribute('role', 'status');
  return node;
}

/** How long a live region stays empty before it is filled. */
const ANNOUNCE_DELAY_MS = 100;

/** A screen reader reads a live region's changes, not what it arrives with: empty it now, fill it a moment later. */
export function announceLater(node: HTMLElement, text: string): void {
  node.textContent = '';
  setTimeout(() => { node.textContent = text; }, ANNOUNCE_DELAY_MS);
}

const written = new WeakMap<Node, string>();

/**
 * Writes `text` into `node` unless it was the last text written there; true when it wrote. For lines that are painted again and
 * again: never ask the page what they say, since the browser's "Translate this page" changes the words and every comparison would
 * then rewrite (and re-announce) them for ever. Every later write to `node` must come through here.
 */
export function writeWords(node: Node, text: string): boolean {
  const last = written.get(node) ?? node.textContent;
  written.set(node, text);
  if (last === text) return false;
  node.textContent = text;
  return true;
}

const arrived = new WeakMap<Element, string>();

/** What `node` said when it was first asked, before the browser's page translator could change it (for a heading read as a flag). */
export function firstWords(node: Element): string {
  const words = arrived.get(node) ?? node.textContent;
  arrived.set(node, words);
  return words;
}

/** Marks key names, hero names, codes and players' own words: the browser's page translator leaves them as written. */
export function asWritten<T extends Element>(node: T): T {
  node.setAttribute('translate', 'no');
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Create an SVG element with attributes and optional text (textContent, never innerHTML). */
export function svgEl(
  tag: string,
  attrs: Readonly<Record<string, string>>,
  text?: string,
): SVGElement {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}

/** A `menuButton`-styled `<button type="button">`; the id and click handler are optional. */
export function menuButton(label: string, onClick?: () => void, id?: string): HTMLButtonElement {
  const b = el('button', 'menuButton', label);
  b.type = 'button';
  if (id !== undefined) b.id = id;
  if (onClick !== undefined) b.addEventListener('click', onClick);
  return b;
}

/** The shared Back link: `<a class="menuLink" href="#main">Back</a>`; href and class are overridable. */
export function backLink(href = '#main', cls = 'menuLink'): HTMLAnchorElement {
  const a = el('a', cls, 'Back');
  a.setAttribute('href', href);
  return a;
}

/** Routes to a hash route (`navigateHash('main')` or `'#main'`); the router follows hashchange. */
export function navigateHash(route: string): void {
  window.location.hash = route.startsWith('#') ? route : `#${route}`;
}

/**
 * `navigateHash` for an address that only passes the player on (nothing behind it, or a screen that failed to load): the history
 * entry is replaced, so Back does not land on it again and bounce. The router hears it a microtask later, never inside a mount.
 */
export function replaceHash(route: string): void {
  const from = window.location.hash;
  queueMicrotask(() => {
    if (window.location.hash !== from) return; // the player moved on meanwhile
    window.history.replaceState(window.history.state, '', route.startsWith('#') ? route : `#${route}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

/** Find a required element by id or throw. */
export function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node;
}

/**
 * Marks a scroll box `data-more` while content continues below its visible end (CSS draws the "More below" cue). Returns the updater.
 * The box is never a Tab stop (its controls are): Firefox makes an overflowing box one, and on the pickers it overflows only while
 * the "Jump to Fight" chip is shown, which trapped Tab between the chip and the body.
 */
export function markMoreBelow(box: HTMLElement): () => void {
  box.tabIndex = -1;
  const update = (): void => {
    box.toggleAttribute('data-more', box.scrollTop + box.clientHeight < box.scrollHeight - 2);
  };
  box.addEventListener('scroll', update, { passive: true });
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (!box.isConnected) ro.disconnect();
      else update();
    });
    ro.observe(box);
    for (const c of box.children) ro.observe(c);
  }
  return update;
}

/** Sets `disabled`; a button greyed out while it held the keys hands them to `fallback`, not to the page. */
export function disableHandingKeys(button: HTMLButtonElement, off: boolean, fallback: HTMLElement): void {
  const held = document.activeElement === button;
  button.disabled = off;
  if (held && off) fallback.focus();
}

/**
 * Keyboard "Jump to Fight" chip shared by the Versus and World Tour pickers: build it as the first control of the form (first Tab
 * stop; CSS shows it only while focused); activating it focuses the first enabled control of `targets` (Fight, else Random).
 */
export function jumpToFightChip(targets: readonly HTMLButtonElement[]): HTMLButtonElement {
  const chip = el('button', 'menuButton vsJumpFight', 'Jump to Fight');
  chip.type = 'button';
  chip.addEventListener('click', () => {
    (targets.find((t) => !t.disabled) ?? targets[0])?.focus();
  });
  return chip;
}

/**
 * Appends `<link rel=stylesheet id=...>` for `assets/css/<file>` to the head once; a second call with the same id adds nothing.
 * A link whose request failed is removed, so the next use asks again; `onFail` lets the caller hide what would be unstyled.
 */
export function ensureCss(id: string, file: string, onFail?: () => void): void {
  if (document.getElementById(id)) return;
  const link = el('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `${import.meta.env.BASE_URL}assets/css/${file}`;
  link.addEventListener('error', () => { link.remove(); onFail?.(); }, { once: true });
  document.head.append(link);
}
