import { getPadOverrides, padButtonFor, padButtonLabel } from '../platform/input/pad-bindings';
import { padUsed } from '../platform/input/pad-used';
import { pauseAside, type PauseAside } from './pause-aside';

/** Pure focus-trap step: the index to focus after Tab (or Shift+Tab) among `count` focusables. */
export function nextFocusIndex(count: number, current: number, backwards: boolean): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return backwards ? count - 1 : 0;
  return backwards ? (current - 1 + count) % count : (current + 1) % count;
}

/** DOM ids of the pause overlay and its give-up button (e2e selectors and CSS key on them). */
export const PAUSE_OVERLAY_ID = 'pauseOverlay';
export const PAUSE_GIVE_UP_ID = 'pauseGiveUp';

/** True while the pause backdrop is mounted and shown (other Escape handlers stand down so Escape only resumes). */
export function isPauseDialogOpen(): boolean {
  const backdrop = document.getElementById(PAUSE_OVERLAY_ID);
  return backdrop !== null && !backdrop.hidden;
}

const FOCUSABLE ='a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The pause hint: the keyboard line, and the pad's once a pad is in use. */
export function pauseHint(): string {
  const keys = 'Press Escape or Shift P to resume.';
  if (!padUsed()) return keys;
  // In the dialog B goes back. A pause button rebound to A or B is a menu key there, so only B resumes (keyboard-agent).
  const start = padButtonFor(getPadOverrides(), 'pause');
  return `${keys} On a gamepad, press ${start > 1 ? `${padButtonLabel(start)} or B` : 'B'}.`;
}

/** One more button a screen adds to the pause dialog, for what a gamepad cannot reach while the fight runs. */
export interface PauseExtra {
  readonly id: string;
  /** Read each time the dialog opens. */
  readonly label: () => string;
  /** `aside` hides the dialog, still paused, and hands the menu keys to `target`; Escape comes back. */
  readonly run: (aside: (target: HTMLElement) => void) => void;
}

let extra: PauseExtra | undefined;

/** Offers `x` in every pause dialog opened from now; returns the remover. One screen is up at a time, so one extra. */
export function setPauseExtra(x: PauseExtra): () => void {
  extra = x;
  return () => {
    if (extra === x) extra = undefined;
  };
}

/** The extra button of one dialog and the aside it may open. */
function extraSlot(backdrop: HTMLElement, box: HTMLElement) {
  let aside: PauseAside | undefined;
  let added: HTMLButtonElement | undefined;
  const end = (): void => {
    aside?.end();
    aside = undefined;
  };
  const back = (): void => {
    end();
    added?.focus();
  };
  return {
    /** Where Tab cycles: the aside's target while one is up. */
    scope: (): HTMLElement => aside?.root ?? box,
    /** Escape in an aside returns to the dialog; false when there is none. */
    back(): boolean {
      if (!aside) return false;
      back();
      return true;
    },
    end,
    /** The hint and the extra button as they are now: a pad may have been used, or the screen's words changed, since the mount. */
    dress(): void {
      const hint = box.querySelector('#pauseHint');
      if (hint) hint.textContent = pauseHint();
      added?.remove();
      added = undefined;
      const x = extra;
      if (!x) return;
      added = menuButton(x.id, x.label(), () => {
        x.run((target) => { aside = pauseAside(backdrop, target, back); });
      });
      box.querySelector('#pauseExit')?.before(added);
    },
  };
}

export interface PauseDialogOptions {
  readonly onResume: () => void;
  /** Tester mode only: adds a "Tester options" button that opens the tester panel. */
  readonly onTester?: () => void;
  /** Local fights: Escape (when no dialog is open) and the touch pause button ask for a pause; absent in Online, which cannot pause. */
  readonly onPause?: () => void;
  /** Local fights: adds a "Restart" button that starts the same fight again. */
  readonly onRestart?: () => void;
  /** Local fights: adds a "Give up" button that ends the match as a loss (the results screen follows, unlike Quit to menu). */
  readonly onConcede?: () => void;
  /** Two players at one screen: whose loss Give up is. Either of them can reach the button, so it names that player. */
  readonly concedeBy?: string;
  /** Where the dialog is mounted; defaults to `document.body`. */
  readonly host?: HTMLElement;
}

export interface PauseDialog {
  readonly isOpen: boolean;
  /** The pause button for touch screens (null when the dialog has no `onPause`). */
  readonly button: HTMLButtonElement | null;
  open(): void;
  close(): void;
  destroy(): void;
}

function menuButton(id: string, text: string, onClick?: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = 'menuButton';
  b.textContent = text;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

const giveUpWords = (by?: string): { label: string; confirm: string; said: string } =>
  by
    ? { label: `${by} gives up`, confirm: `Really? ${by} loses`, said: `Press again to confirm. ${by} loses.` }
    : { label: 'Give up', confirm: 'Really give up?', said: 'Press Give up again to confirm.' };

/** Two-step Give up: the first click arms it (label asks), the second concedes; `reset` (open or close) disarms. */
function giveUpButton(onConcede: () => void, status: HTMLElement, by?: string): HTMLButtonElement {
  const words = giveUpWords(by);
  const b = menuButton(PAUSE_GIVE_UP_ID, words.label);
  b.dataset.label = words.label;
  b.addEventListener('click', () => {
    if (b.dataset.armed === '1') {
      onConcede();
      return;
    }
    b.dataset.armed = '1';
    b.textContent = words.confirm;
    status.textContent = words.said;
  });
  return b;
}

function disarmGiveUp(box: HTMLElement): void {
  const b = box.querySelector<HTMLButtonElement>('#pauseGiveUp');
  if (!b) return;
  delete b.dataset.armed;
  b.textContent = b.dataset.label ?? '';
  const status = box.querySelector<HTMLElement>('#pauseStatus');
  if (status) status.textContent = '';
}

function buildDialogDom(opts: PauseDialogOptions): { backdrop: HTMLElement; box: HTMLElement; resume: HTMLButtonElement } {
  const backdrop = document.createElement('div');
  backdrop.id = PAUSE_OVERLAY_ID;
  backdrop.className = 'pauseBackdrop';
  backdrop.hidden = true;

  const box = document.createElement('div');
  box.className = 'pauseDialog';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'pauseTitle');
  box.setAttribute('aria-describedby', 'pauseHint');

  const title = document.createElement('h2');
  title.id = 'pauseTitle';
  title.textContent = 'Paused';
  const hint = document.createElement('p');
  hint.id = 'pauseHint';
  hint.textContent = pauseHint();
  const resume = menuButton('pauseResume', 'Resume');
  const exit = document.createElement('a');
  exit.id = 'pauseExit';
  exit.className = 'menuButton';
  exit.href = '#main';
  exit.textContent = 'Quit to menu';
  box.append(title, hint, resume);
  if (opts.onRestart) box.append(menuButton('pauseRestart', 'Restart', opts.onRestart));
  if (opts.onConcede) {
    // Polite live region (visually hidden) so screen readers hear the confirm step; the button text swap alone is silent.
    const status = document.createElement('div');
    status.id = 'pauseStatus';
    status.className = 'srOnly';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    box.append(giveUpButton(opts.onConcede, status, opts.concedeBy), status);
  }
  if (opts.onTester) box.append(menuButton('pauseTester', 'Tester options', opts.onTester));
  box.append(exit);
  backdrop.append(box);
  // A click back into the window beside the buttons must not move focus to <body>, where Enter and Space do nothing.
  backdrop.addEventListener('mousedown', (e) => {
    if (!(e.target as Element).closest(FOCUSABLE)) e.preventDefault();
  });
  return { backdrop, box, resume };
}

function buildPauseButton(onPause: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'pauseButton';
  button.className = 'pauseButton';
  button.textContent = 'Pause';
  button.setAttribute('aria-label', 'Pause');
  button.addEventListener('click', onPause);
  return button;
}

/**
 * Modal pause overlay: `role="dialog"` with `aria-modal`, focus moves in on open and back on close,
 * Tab and Shift+Tab cycle inside it, and Escape resumes.
 */
export function createPauseDialog(opts: PauseDialogOptions): PauseDialog {
  const host = opts.host ?? document.body;
  const { backdrop, box, resume } = buildDialogDom(opts);
  host.append(backdrop);

  let open = false;
  let returnTo: Element | null = null;
  const slot = extraSlot(backdrop, box);

  const button = opts.onPause ? buildPauseButton(opts.onPause) : null;
  if (button) host.append(button);

  const onKey = (e: KeyboardEvent): void => {
    if (!open) {
      const t = e.target;
      const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
      if (e.key === 'Escape' && !e.defaultPrevented && !e.repeat && !typing && opts.onPause) {
        e.preventDefault();
        opts.onPause();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat && !slot.back()) opts.onResume();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...slot.scope().querySelectorAll<HTMLElement>(FOCUSABLE)];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = items[nextFocusIndex(items.length, at, e.shiftKey)];
    e.preventDefault();
    to?.focus();
  };
  resume.addEventListener('click', () => {
    opts.onResume();
  });
  document.addEventListener('keydown', onKey);

  return {
    get isOpen() {
      return open;
    },
    button,
    open() {
      if (open) return;
      open = true;
      returnTo = document.activeElement;
      disarmGiveUp(box);
      slot.dress();
      backdrop.hidden = false;
      resume.focus();
    },
    close() {
      if (!open) return;
      open = false;
      slot.end();
      backdrop.hidden = true;
      disarmGiveUp(box);
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
      returnTo = null;
    },
    destroy() {
      document.removeEventListener('keydown', onKey);
      slot.end();
      backdrop.remove();
      button?.remove();
      // Torn down while open (Restart or Give up): hand focus back like close() does, not to <body>.
      if (open && returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
      returnTo = null;
      open = false;
    },
  };
}
