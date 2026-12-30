/** A browser opens its file chooser or a new tab only for a key, click or touch: a gamepad press would do nothing and say nothing. */

export const NO_FILE_BY_PAD = 'Choosing a file needs a keyboard or mouse.';

export const NO_TAB_BY_PAD = 'Opening a new tab needs a keyboard or mouse.';

/** Calls `say` when `opener` is pressed without the user activation a chooser or new tab needs (older browsers do not tell). */
export function sayIfNoChooser(opener: HTMLElement, say: (text: string) => void, words: string = NO_FILE_BY_PAD): void {
  opener.addEventListener('click', () => {
    const activation = (navigator as { readonly userActivation?: { readonly isActive: boolean } }).userActivation;
    if (activation?.isActive === false) say(words);
  });
}
