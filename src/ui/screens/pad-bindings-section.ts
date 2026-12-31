import {
  PAD_BINDINGS_KEY,
  PAD_DEADZONE_DEFAULT,
  PAD_DEADZONE_KEY,
  PAD_DEADZONE_MAX,
  PAD_DEADZONE_MIN,
  PAD_ROWS,
  getPadDeadzone,
  setPadDeadzone,
  getPadOverrides,
  padBind,
  padButtonFor,
  padButtonLabel,
  setPadOverrides,
  type PadOverrides,
} from '../../game/platform/input/pad-bindings';
import { isShortcut } from '../../game/platform/input/bindings';
import { claimPad } from '../../game/platform/input/pad-owner';
import { watchStoredKey } from '../../game/platform/storage/watch-stored-key';
import { percentWords } from '../../game/platform/text';
import { el, statusEl } from '../dom';
import { bindingTable, NOT_SAVED_NOTE, relabelRows } from './binding-table';

export interface PadSection {
  readonly node: HTMLElement;
  /** Stops any capture in progress (call on unmount). */
  dispose(): void;
  /** Ends a capture in progress (restores its button label); a no-op when none is live. */
  cancel(): void;
}

/** DOM id of the stick deadzone slider (its hint is `${PAD_DEADZONE_ID}-hint`); not the storage key. */
export const PAD_DEADZONE_ID = 'padDeadzone';
/** DOM id of the section heading; the section's `aria-labelledby` points at it. */
export const PAD_BINDINGS_HEADING_ID = 'padBindingsHeading';
/** DOM id of the "reset to defaults" button. */
export const RESET_PAD_BINDINGS_ID = 'resetPadBindings';

const POLL_MS = 50;
/** A capture with a gamepad connected gives up after this: every button can be bound, so a pad has no other way out. */
export const PAD_CAPTURE_MS = 8000;
const WAIT_WORDS = `wait ${String(PAD_CAPTURE_MS / 1000)} seconds to cancel`;

/**
 * Rows are named for a match from the menu; a fight started from the Garrison reads these two buttons differently (`ROW_CMDS` in
 * input/gamepad.ts).
 */
const GARRISON_NOTES: Readonly<Record<string, string>> = {
  capture: 'Snag in a Garrison fight',
  swap2: 'Tag 2 in a Garrison fight',
};

function pads(): readonly (Gamepad | null)[] {
  try {
    return typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : [];
  } catch {
    return [];
  }
}

/** Indices of every pressed button on these pads (by default every connected one). */
function heldButtons(of: readonly (Gamepad | null)[] = pads()): Set<number> {
  const held = new Set<number>();
  for (const p of of)
    p?.buttons.forEach((b, i) => (b.pressed || b.value > 0.5 ? held.add(i) : undefined));
  return held;
}

/**
 * What is down on each pad at its first reading of a capture: the press that woke or plugged back one is no answer until let go.
 * The first call gives every button now down.
 */
function firstReadings(): () => Set<number> {
  let listed: readonly boolean[] = [];
  return () => {
    const now = pads();
    const down = heldButtons(now.filter((_, i) => listed[i] !== true));
    listed = now.map((p) => p !== null);
    return down;
  };
}

/**
 * One poll of a capture in progress. `ignore` holds the buttons that were already down when capture began; a button leaves
 * it once released, and the first held button not in it is the fresh hit. Pure: returns the next `ignore` set.
 */
export function freshPadHit(
  ignore: ReadonlySet<number>,
  held: ReadonlySet<number>,
): { hit: number | undefined; ignore: Set<number> } {
  const next = new Set([...ignore].filter((i) => held.has(i)));
  return { hit: [...held].find((i) => !next.has(i)), ignore: next };
}

function buildTable(): { table: HTMLElement; body: HTMLElement } {
  const table = bindingTable('Gamepad controls', ['Action', 'Button']);
  const body = el('tbody');
  table.append(body);
  return { table, body };
}

/** The stick-deadzone slider, its help text and its reset button; announces the reset through `status`. */
function deadzoneBox(status: HTMLElement): { readonly node: HTMLElement; readonly refresh: () => void } {
  const dzLabel = el('label', 'settingsOption', 'Stick deadzone: ');
  const dz = el('input');
  dz.type = 'range';
  dz.id = PAD_DEADZONE_ID;
  dz.min = String(PAD_DEADZONE_MIN);
  dz.max = String(PAD_DEADZONE_MAX);
  dz.step = '0.05';
  const dzText = el('span');
  const showDz = (v: number): void => {
    dz.value = String(v);
    const pct = percentWords(v * 100);
    dz.setAttribute('aria-valuetext', pct);
    dzText.textContent = ` ${pct}`;
  };
  showDz(getPadDeadzone());
  dz.addEventListener('input', () => {
    const saved = setPadDeadzone(Number(dz.value), true);
    showDz(getPadDeadzone());
    // A slider fires many times: the line is written only when it has to change, so it is announced once.
    const note = NOT_SAVED_NOTE.trim();
    if (!saved && status.textContent !== note) status.textContent = note;
    else if (saved && status.textContent === note) status.textContent = '';
  });
  const dzHelp = el(
    'p',
    undefined,
    'A higher deadzone ignores small stick movements (drift); a lower one reacts sooner.',
  );
  dzHelp.id = `${PAD_DEADZONE_ID}-hint`;
  dz.setAttribute('aria-describedby', dzHelp.id);
  const dzReset = el('button', 'menuButton', 'Reset stick deadzone');
  dzReset.type = 'button';
  dzReset.id = 'resetPadDeadzone';
  dzReset.addEventListener('click', () => {
    const saved = setPadDeadzone(PAD_DEADZONE_DEFAULT, true);
    showDz(getPadDeadzone());
    status.textContent = `Stick deadzone reset to ${percentWords(PAD_DEADZONE_DEFAULT * 100)}.${saved ? '' : NOT_SAVED_NOTE}`;
  });
  dzLabel.append(dz, dzText);
  const dzBox = el('div');
  dzBox.append(dzLabel, dzHelp, dzReset);
  return { node: dzBox, refresh: () => { showDz(getPadDeadzone()); } };
}

function padRow(
  row: { id: string; label: string },
  label: string,
  onActivate: (btn: HTMLElement) => void,
): HTMLElement {
  const btn = el('button', 'menuButton', label);
  btn.type = 'button';
  btn.id = `pad-${row.id}`;
  btn.setAttribute('aria-label', `${row.label}, gamepad button: ${label}. Activate to change.`);
  btn.addEventListener('click', () => {
    onActivate(btn);
  });
  const tr = el('tr');
  const th = el('th', undefined, row.label);
  th.scope = 'row';
  const note = GARRISON_NOTES[row.id];
  if (note !== undefined) {
    const small = el('small', undefined, note);
    small.id = `pad-${row.id}-note`;
    btn.setAttribute('aria-describedby', small.id);
    th.append(el('br'), small);
  }
  const td = el('td');
  td.append(btn);
  tr.append(th, td);
  return tr;
}

function captureStatus(label: string): string {
  return padConnected()
    ? `Press the new gamepad button for ${label}, or ${WAIT_WORDS}. Escape cancels too.`
    : `No gamepad detected. Connect one and press any button on it, then press the new button for ${label}, or ${WAIT_WORDS}. Escape cancels too.`;
}

function padConnected(): boolean {
  return pads().some((p) => p !== null);
}

function boundStatus(label: string, name: string, swappedWith: string | undefined): string {
  return swappedWith === undefined
    ? `${label} is now ${name}.`
    : `${label} is now ${name}; ${swappedWith} took its old button.`;
}

/**
 * The gamepad part of the controls screen: one button per action; activate it (Enter or Space or a click), then press the
 * new button on the pad. Everything is announced in words through its own status region; Escape cancels, Tab leaves, and it gives up by itself
 * (PAD_CAPTURE_MS) for a player with only a gamepad.
 */
export function padBindingsSection(onCaptureStart?: () => void, onChange?: () => void): PadSection {
  let stop: (() => void) | null = null;
  const node = el('section', 'padBindings');
  node.setAttribute('aria-labelledby', PAD_BINDINGS_HEADING_ID);
  const heading = el('h2', undefined, 'Gamepad buttons');
  heading.id = PAD_BINDINGS_HEADING_ID;
  const help = el(
    'p',
    undefined,
    `Choose an action, then press the new button on your gamepad. To cancel, press Escape or wait ${String(PAD_CAPTURE_MS / 1000)} seconds. A button used by another action is swapped with it.`,
  );
  const status = statusEl('div', 'menuStatus');
  const { table, body } = buildTable();

  // Never a copy kept here: a second tab may have changed the buttons since this screen opened.
  const save = (next: PadOverrides): string => {
    const saved = setPadOverrides(next, true);
    onChange?.();
    return saved ? '' : NOT_SAVED_NOTE;
  };

  const rows = (): HTMLElement[] =>
    PAD_ROWS.map((row) =>
      padRow(row, padButtonLabel(padButtonFor(getPadOverrides(), row.id)), (btn) => {
        startCapture(row.id, row.label, btn);
      }),
    );
  const render = (): void => {
    body.replaceChildren(...rows());
  };

  const finish = (focusId: string | null): void => {
    stop?.();
    stop = null;
    render();
    if (focusId !== null) document.getElementById(focusId)?.focus();
  };

  const startCapture = (id: string, label: string, clicked: HTMLElement): void => {
    let btn = clicked;
    if (stop !== null) {
      // Switching from another capture: finish it with a re-render so its button reads its real label again.
      finish(null);
      btn = document.getElementById(clicked.id) ?? clicked;
      // The pressed button was rebuilt with the rest: the keyboard goes to the new one, not to the page.
      btn.focus({ preventScroll: true });
    }
    onCaptureStart?.();
    btn.textContent = 'Press a button...';
    btn.classList.add('keyCapturing');
    status.textContent = captureStatus(label);
    // Buttons already down when capture starts (the one that was just used to confirm) never count.
    const woken = firstReadings();
    let ignore: ReadonlySet<number> = woken();
    let waited = 0;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Tab') {
        status.textContent = 'Cancelled.';
        finish(btn.id);
        return;
      }
      if (isShortcut(e)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || e.code !== 'Escape') return;
      status.textContent = 'Cancelled.';
      finish(btn.id);
    };
    const timer = setInterval(() => {
      const polled = freshPadHit(new Set([...ignore, ...woken()]), heldButtons());
      ignore = polled.ignore;
      const hit = polled.hit;
      if (hit === undefined) {
        // Not counted while there is no gamepad: the player may still be plugging one in.
        if (padConnected()) waited += POLL_MS;
        if (waited < PAD_CAPTURE_MS) return;
        status.textContent = `No button pressed. ${label} is unchanged.`;
        finish(btn.id);
        return;
      }
      const r = padBind(getPadOverrides(), id, hit);
      const note = save(r.overrides);
      const name = padButtonLabel(hit);
      status.textContent = boundStatus(label, name, r.swappedWith) + note;
      finish(btn.id);
    }, POLL_MS);
    window.addEventListener('keydown', onKey, true);
    // The next pad press is the answer, not a menu move.
    const releasePad = claimPad();
    stop = () => {
      releasePad();
      clearInterval(timer);
      window.removeEventListener('keydown', onKey, true);
    };
  };

  const reset = el('button', 'menuButton', 'Reset gamepad buttons');
  reset.type = 'button';
  reset.id = RESET_PAD_BINDINGS_ID;
  reset.addEventListener('click', () => {
    const note = save({});
    status.textContent = `Gamepad buttons reset to defaults.${note}`;
    onCaptureStart?.();
    finish(null);
  });

  render();
  const deadzone = deadzoneBox(status);
  node.append(heading, help, table, reset, deadzone.node, status);
  // A second tab's change is read again by now (pad-bindings.ts listens first): write it into what is on screen.
  const unwatch = [PAD_BINDINGS_KEY, PAD_DEADZONE_KEY].map((key) =>
    watchStoredKey(key, () => {
      relabelRows(body, rows());
      deadzone.refresh();
      onChange?.();
    }),
  );
  return {
    node,
    cancel() {
      if (stop === null) return;
      status.textContent = 'Cancelled.';
      finish(null);
    },
    dispose() {
      for (const off of unwatch) off();
      stop?.();
      stop = null;
    },
  };
}
