/** A browser opens its file chooser only for a key, click or touch: a gamepad press would otherwise do nothing and say nothing. */

export const NO_FILE_BY_PAD = 'Choosing a file needs a keyboard or mouse.';

/** Calls `say` when `opener` is pressed without the user activation a file chooser needs (older browsers do not tell). */
export function sayIfNoChooser(opener: HTMLElement, say: (text: string) => void): void {
  opener.addEventListener('click', () => {
    const activation = (navigator as { readonly userActivation?: { readonly isActive: boolean } }).userActivation;
    if (activation?.isActive === false) say(NO_FILE_BY_PAD);
  });
}
