import { PAD_PRESS_EVENT } from '@ui/pad-nav';

/** How long the keys and pad buttons must rest before the button listens. */
const SETTLE_MS = 500;

/** For a button that takes the focus as its screen appears: an Enter, Space, A or B already on its way is not an answer to it. */
export function settlePresses(button: HTMLElement | null): void {
  let last = performance.now();
  const hold = (e: Event): void => {
    if (performance.now() - last < SETTLE_MS) e.preventDefault();
    last = performance.now();
  };
  button?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') hold(e);
  });
  button?.addEventListener(PAD_PRESS_EVENT, hold);
}
