import { PAD_PRESS_EVENT } from './pad-nav';

/** How long the keys and pad buttons must rest before the button listens. */
const SETTLE_MS = 500;

/**
 * For a button that takes the focus as its screen appears: an Enter, Space, A or B already on its way is not an answer to it.
 * Nor is a key's auto-repeat, ever: the system's repeat delay can outlast the rest.
 * Firefox clicks on Space's keyup whatever became of the keydown, so only a press accepted on the way down may come up.
 * Calling it again on a button starts its rest again.
 */
const rearm = new WeakMap<HTMLElement, () => void>();

export function settlePresses(button: HTMLElement | null): void {
  const again = button === null ? undefined : rearm.get(button);
  if (again) { again(); return; }
  let last = performance.now();
  let spaceTaken = false;
  if (button) rearm.set(button, () => { last = performance.now(); spaceTaken = false; });
  const hold = (e: Event): void => {
    if (performance.now() - last < SETTLE_MS || (e as Partial<KeyboardEvent>).repeat === true) e.preventDefault();
    last = performance.now();
  };
  button?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') hold(e);
    if (e.key === ' ' && !e.repeat) spaceTaken = !e.defaultPrevented;
  });
  button?.addEventListener('keyup', (e) => {
    if (e.key !== ' ') return;
    if (!spaceTaken) e.preventDefault();
    spaceTaken = false;
  });
  button?.addEventListener(PAD_PRESS_EVENT, hold);
}
