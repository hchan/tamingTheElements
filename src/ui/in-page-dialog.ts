/**
 * In-page replacements for the browser's alert and confirm boxes, which a gamepad cannot answer. The menu keys already
 * work inside `aria-modal` (`pad-nav.ts`: A activates, B sends Escape). One dialog at a time, on the body.
 */
import './styles/in-page-dialog.css';
import { el, menuButton } from './dom';

interface Spec {
  readonly title: string;
  readonly message: string;
  /** The action's label; without one there is only OK. */
  readonly action?: string;
}

let cancelOpen: (() => void) | undefined;

/** True for the action button; false for Cancel, OK, Escape or leaving the screen. */
function openDialog({ title, message, action }: Spec): Promise<boolean> {
  cancelOpen?.();
  return new Promise((resolve) => {
    const returnTo = document.activeElement;
    const backdrop = el('div', 'askBackdrop');
    const box = el('div', 'askDialog');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'askTitle');
    box.setAttribute('aria-describedby', 'askMessage');
    const heading = el('h2', undefined, title);
    heading.id = 'askTitle';
    const text = el('p', undefined, message);
    text.id = 'askMessage';

    const done = (yes: boolean): void => {
      cancelOpen = undefined;
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('hashchange', cancel);
      backdrop.remove();
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
      resolve(yes);
    };
    const cancel = (): void => {
      done(false);
    };
    // The safe choice comes first and takes focus.
    const safe = menuButton(action === undefined ? 'OK' : 'Cancel', cancel, 'askSafe');
    const buttons = [safe];
    if (action !== undefined) {
      const act = menuButton(action, undefined, 'askAction');
      // The second half of a double-click on the button that opened the dialog is not an answer to it.
      act.addEventListener('click', (e) => {
        if (e.detail <= 1) done(true);
      });
      buttons.push(act);
    }

    // Capture on window: the page behind must not also act on Escape or move Tab out of the dialog.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) cancel();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        const at = buttons.findIndex((b) => b === document.activeElement);
        const step = e.shiftKey ? -1 : 1;
        const next = at < 0 ? 0 : (at + step + buttons.length) % buttons.length;
        buttons[next]?.focus();
      } else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
        // The key that opened the dialog, still held, must not answer it.
        e.preventDefault();
      }
    };

    // A click on the dimmed page must not take focus out of the dialog.
    backdrop.addEventListener('mousedown', (e) => {
      if (!(e.target instanceof HTMLButtonElement)) e.preventDefault();
    });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('hashchange', cancel);
    box.append(heading, text, ...buttons);
    backdrop.append(box);
    document.body.append(backdrop);
    cancelOpen = cancel;
    safe.focus();
  });
}

/** A message with one OK button, in place of `alert`. */
export async function showNotice(title: string, message: string): Promise<void> {
  await openDialog({ title, message });
}

/** Cancel (focused first) or `action`, in place of `confirm`; true only for the action. */
export function askConfirm(title: string, message: string, action: string): Promise<boolean> {
  return openDialog({ title, message, action });
}
