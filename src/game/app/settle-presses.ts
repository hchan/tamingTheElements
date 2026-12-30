export { settlePresses } from '@ui/settle-presses';

/** A card that takes the focus past its heading: `button` reads the card's `parts` after its own name, so a screen reader hears what happened. */
export function describeByCard(card: HTMLElement, button: HTMLElement | null | undefined, parts: string): void {
  if (!button) return;
  const ids = [...card.querySelectorAll(parts)].map((part, i) => (part.id ||= `${card.id}Line${String(i)}`));
  button.setAttribute('aria-describedby', ids.join(' '));
}
