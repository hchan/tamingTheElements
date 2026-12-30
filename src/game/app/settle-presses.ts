import { PAD_PRESS_EVENT } from '@ui/pad-nav';

/** How long the keys and pad buttons must rest before the button listens. */
const SETTLE_MS = 500;

/**
 * For a button that takes the focus as its screen appears: an Enter, Space, A or B already on its way is not an answer to it.
 * Nor is a key's auto-repeat, ever: the system's repeat delay can outlast the rest.
 * Calling it again on a button starts its rest again.
 */
const rearm = new WeakMap<HTMLElement, () => void>();

export function settlePresses(button: HTMLElement | null): void {
  const again = button === null ? undefined : rearm.get(button);
  if (again) { again(); return; }
  let last = performance.now();
  if (button) rearm.set(button, () => { last = performance.now(); });
  const hold = (e: Event): void => {
    if (performance.now() - last < SETTLE_MS || (e as Partial<KeyboardEvent>).repeat === true) e.preventDefault();
    last = performance.now();
  };
  button?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') hold(e);
  });
  button?.addEventListener(PAD_PRESS_EVENT, hold);
}

/** A card that takes the focus past its heading: `button` reads the card's `parts` after its own name, so a screen reader hears what happened. */
export function describeByCard(card: HTMLElement, button: HTMLElement | null | undefined, parts: string): void {
  if (!button) return;
  const ids = [...card.querySelectorAll(parts)].map((part, i) => (part.id ||= `${card.id}Line${String(i)}`));
  button.setAttribute('aria-describedby', ids.join(' '));
}
