import { codeLabel } from '../platform/input/bindings';
import { getPadOverrides, isPadMenuButton, PAD_BINDINGS_KEY, padButtonFor, padButtonLabel } from '../platform/input/pad-bindings';
import { padUsed } from '../platform/input/pad-used';
import { pauseAside, type PauseAside } from './pause-aside';
import { watchStoredKey } from '../platform/storage/watch-stored-key';

/** Pure focus-trap step: the index to focus after Tab (or Shift+Tab) among `count` focusables. */
export function nextFocusIndex(count: number, current: number, backwards: boolean): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return backwards ? count - 1 : 0;
  return backwards ? (current - 1 + count) % count : (current + 1) % count;
}

/** DOM ids of the pause overlay and its give-up button (e2e selectors and CSS key on them). */
export const PAUSE_OVERLAY_ID = 'pauseOverlay';
export const PAUSE_GIVE_UP_ID = 'pauseGiveUp';
/** Two players on one keyboard: Player 2's own Give up button. */
export const PAUSE_GIVE_UP_TWO_ID = 'pauseGiveUpTwo';

/** True while the pause backdrop is mounted and shown (other Escape handlers stand down so Escape only resumes). */
export function isPauseDialogOpen(): boolean {
  if (typeof document === 'undefined') return false; // the training session is tested without a page
  const backdrop = document.getElementById(PAUSE_OVERLAY_ID);
  return backdrop !== null && !backdrop.hidden;
}

/** Told when a pause screen opens (true) and closes (false). One torn down while open tells nothing: what waited stays put. */
const pauseWatchers = new Set<(open: boolean) => void>();
const tellPause = (open: boolean): void => {
  for (const watch of [...pauseWatchers]) watch(open);
};

/**
 * Runs `fn` after `ms` of words over the fight being readable. The pause screen covers them: opening it stops the count, closing
 * it starts the full `ms` again. Returns cancel.
 */
export function readingTimer(fn: () => void, ms: number): () => void {
  let timer = 0;
  const cancel = (): void => {
    window.clearTimeout(timer);
    pauseWatchers.delete(watch);
  };
  const arm = (): void => {
    timer = window.setTimeout(() => {
      // The page may be gone already (a test's DOM torn down before the timer fires).
      if (typeof window === 'undefined') return;
      cancel();
      fn();
    }, ms);
  };
  const watch = (open: boolean): void => {
    window.clearTimeout(timer);
    if (!open) arm();
  };
  pauseWatchers.add(watch);
  if (!isPauseDialogOpen()) arm();
  return cancel;
}

/** Runs `fn` now, or when the pause screen that holds the fight (one with an aside up too) closes. Returns cancel. */
export function afterPause(fn: () => void): () => void {
  const watch = (open: boolean): void => {
    if (open) return;
    pauseWatchers.delete(watch);
    fn();
  };
  if (isPauseDialogOpen()) pauseWatchers.add(watch);
  else fn();
  return () => { pauseWatchers.delete(watch); };
}

const FOCUSABLE ='a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The pause hint: the keyboard line, and the pad's once a pad is in use. */
export function pauseHint(): string {
  // The key is physical (KeyP); its name is what this keyboard prints there.
  const keys = `Press Escape or Shift ${codeLabel('KeyP')} to resume.`;
  if (!padUsed()) return keys;
  // In the dialog B goes back. A pause button rebound to a menu button works the menu there, so only B resumes (keyboard-agent).
  const start = padButtonFor(getPadOverrides(), 'pause');
  return `${keys} On a gamepad, press ${isPadMenuButton(start) ? 'B' : `${padButtonLabel(start)} or B`}.`;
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
      box.querySelector('#pauseQuitNote, #pauseExit')?.before(added);
    },
  };
}

/** The key list: column headings, then one row per action (its name first). */
export interface PauseKeys {
  readonly heads: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** Rebuilds the key table from `keys` as they are now (rebinds, a tag to another hero, a pad taken up). */
function dressKeys(box: HTMLElement, keys: PauseKeys | undefined): void {
  const table = box.querySelector<HTMLTableElement>('#pauseKeys');
  if (!table) return;
  table.hidden = !keys;
  table.replaceChildren();
  if (!keys) return;
  table.createCaption().textContent = 'Your controls';
  const head = table.createTHead().insertRow();
  for (const text of keys.heads) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = text;
    head.append(th);
  }
  const body = table.createTBody();
  for (const [action, ...cells] of keys.rows) {
    const row = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = action ?? '';
    row.append(th);
    for (const text of cells) row.insertCell().textContent = text;
  }
}

export interface PauseDialogOptions {
  /** A fight's key list, read each time the dialog opens. */
  readonly keys?: () => PauseKeys | undefined;
  readonly onResume: () => void;
  /** Tester mode only: adds a "Tester options" button that opens the tester panel. */
  readonly onTester?: () => void;
  /** Local fights: Escape (when no dialog is open) and the touch pause button ask for a pause; absent in Online, which cannot pause. */
  readonly onPause?: () => void;
  /** Local fights: adds a "Restart" button that starts the same fight again. */
  readonly onRestart?: () => void;
  /** Local fights: adds a "Give up" button that ends the match as a loss (the results screen follows, unlike Quit to menu). */
  readonly onConcede?: (side: 0 | 1) => void;
  /** A line above the link to the menu saying what leaving costs. */
  readonly quitNote?: string;
  /** Two players share this dialog, so each gets a Give up button that names them. */
  readonly twoPlayers?: boolean;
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

const GIVE_UP_LABEL = 'Give up';
const GIVE_UP_CONFIRM_LABEL = 'Really give up?';

const GIVE_UP_CONFIRM_ANNOUNCEMENT = 'Press Give up again to confirm.';

/** Two-step Give up: the first click arms it (label asks), the second concedes; `reset` (open or close) disarms. */
function giveUpButton(id: string, label: string, confirm: string, onConcede: () => void, status: HTMLElement): HTMLButtonElement {
  const b = menuButton(id, label);
  b.dataset.giveUp = label;
  b.addEventListener('click', (e) => {
    if (b.dataset.armed === '1') {
      if (e.detail > 1) return; // the second half of a double-click is not an answer to the question
      onConcede();
      return;
    }
    b.dataset.armed = '1';
    b.textContent = confirm;
    status.textContent = GIVE_UP_CONFIRM_ANNOUNCEMENT;
  });
  return b;
}

/** One Give up button, or one per player when two share the dialog (the loss must go to whoever gives up). */
function giveUpButtons(onConcede: (side: 0 | 1) => void, twoPlayers: boolean, status: HTMLElement): HTMLButtonElement[] {
  if (!twoPlayers) return [giveUpButton(PAUSE_GIVE_UP_ID, GIVE_UP_LABEL, GIVE_UP_CONFIRM_LABEL, () => { onConcede(0); }, status)];
  return [
    giveUpButton(PAUSE_GIVE_UP_ID, 'Player 1 gives up', 'Player 1: really give up?', () => { onConcede(0); }, status),
    giveUpButton(PAUSE_GIVE_UP_TWO_ID, 'Player 2 gives up', 'Player 2: really give up?', () => { onConcede(1); }, status),
  ];
}

function disarmGiveUp(box: HTMLElement): void {
  const buttons = box.querySelectorAll<HTMLButtonElement>('button[data-give-up]');
  if (buttons.length === 0) return;
  for (const b of buttons) {
    delete b.dataset.armed;
    b.textContent = b.dataset.giveUp ?? GIVE_UP_LABEL;
  }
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
  box.append(title, hint);
  // With a key list the buttons stand beside it, so both fit a 720 px high window.
  let actions = box;
  if (opts.keys) {
    box.classList.add('pauseDialogKeys');
    const columns = document.createElement('div');
    columns.className = 'pauseColumns';
    actions = document.createElement('div');
    const table = document.createElement('table');
    table.id = 'pauseKeys';
    columns.append(actions, table);
    box.append(columns);
  }
  actions.append(resume);
  if (opts.onRestart) actions.append(menuButton('pauseRestart', 'Restart', opts.onRestart));
  if (opts.onConcede) {
    // Polite live region (visually hidden) so screen readers hear the confirm step; the button text swap alone is silent.
    const status = document.createElement('div');
    status.id = 'pauseStatus';
    status.className = 'srOnly';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    actions.append(...giveUpButtons(opts.onConcede, opts.twoPlayers === true, status), status);
  }
  if (opts.onTester) actions.append(menuButton('pauseTester', 'Tester options', opts.onTester));
  if (opts.quitNote !== undefined) {
    const note = document.createElement('p');
    note.id = 'pauseQuitNote';
    note.textContent = opts.quitNote;
    exit.setAttribute('aria-describedby', note.id);
    actions.append(note);
  }
  actions.append(exit);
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
  // A local fight (it has `onPause`) gets its keys back: a button left focused would take Space and Enter from the hero,
  // and a keyboard has no other way from it to the fight. The join-in picker's hero is the exception: it is the friend's
  // highlight, and Space and Enter on it stay Player 1's (join-in-keys.ts).
  const giveBack = (): void => {
    const to = returnTo instanceof HTMLElement && returnTo.isConnected ? returnTo : null;
    const picking = to?.closest('.joinInPick') != null;
    if (opts.onPause && !picking) (document.activeElement as HTMLElement | null)?.blur();
    else to?.focus(picking ? { focusVisible: true } : undefined);
    returnTo = null;
  };
  const slot = extraSlot(backdrop, box);
  // Another tab's gamepad layout applies to the fight at once: an open dialog names the new buttons.
  const unwatch = watchStoredKey(PAD_BINDINGS_KEY, () => {
    if (!open) return;
    dressKeys(box, opts.keys?.());
    const hint = box.querySelector('#pauseHint');
    if (hint) hint.textContent = pauseHint();
  });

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
      dressKeys(box, opts.keys?.());
      backdrop.hidden = false;
      resume.focus();
      tellPause(true);
    },
    close() {
      if (!open) return;
      open = false;
      slot.end();
      backdrop.hidden = true;
      disarmGiveUp(box);
      giveBack();
      tellPause(false);
    },
    destroy() {
      unwatch();
      document.removeEventListener('keydown', onKey);
      slot.end();
      // Torn down while open (Restart, Give up, Quit to menu): hand focus back like close() does, unless the next
      // screen has already taken the keys (the game goes a frame after that screen is drawn and focused).
      const at = document.activeElement;
      if (open && (at === document.body || backdrop.contains(at) || at === button)) giveBack();
      backdrop.remove();
      button?.remove();
      returnTo = null;
      open = false;
    },
  };
}
