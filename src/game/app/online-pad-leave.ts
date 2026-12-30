import { el } from '@ui/dom';
import '@ui/styles/online-leave.css';
import { getPadOverrides, isPadMenuButton, padButtonFor, padButtonLabel } from '../platform/input/pad-bindings';
import { createPadPress } from '../platform/input/pad-hand';
import { LEAVE_PROMPT_ID } from '../platform/input/pad-leave-close';
import { firstPad, type PadSnapshot } from '../platform/input/pad-select';
import { screenCovered } from '../platform/input/screen-cover';

/**
 * A gamepad's way out of a live online match: the pause button opens a small Leave prompt. An online match never pauses, so
 * the prompt is only DOM over the arena: the fight keeps reading the pad and stepping, and the opponent plays on. The menu
 * keys (ui/pad-nav) work in it because it is a modal.
 */
export interface PadLeave {
  readonly isOpen: boolean;
  /** Watches the pad while a match is live; off closes the prompt. */
  watch(live: boolean): void;
}

export { LEAVE_PROMPT_ID };

function listPads(): ArrayLike<PadSnapshot | null> {
  try {
    return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
  } catch {
    return []; // the browser refuses the read
  }
}

function pauseDown(pad: PadSnapshot): boolean {
  const b = pad.buttons[padButtonFor(getPadOverrides(), 'pause')];
  return b !== undefined && (b.pressed || (b.value ?? 0) > 0.5);
}

interface Prompt {
  readonly root: HTMLElement;
  readonly stay: HTMLButtonElement;
}

function button(id: string, text: string, onClick: (e: MouseEvent) => void): HTMLButtonElement {
  const b = el('button', 'menuButton', text);
  b.type = 'button';
  b.id = id;
  b.addEventListener('click', onClick);
  return b;
}

/** Leave takes two presses, as Give up does: A is also an attack, and the d-pad that walks also moves focus. */
function buildPrompt(onStay: () => void, onLeave: () => void): Prompt {
  const root = el('div', 'onlineLeavePrompt');
  root.id = LEAVE_PROMPT_ID;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'onlineLeaveTitle');
  root.setAttribute('aria-describedby', 'onlineLeaveHint');
  const title = el('h2', undefined, 'Leave the match?');
  title.id = 'onlineLeaveTitle';
  const start = padButtonFor(getPadOverrides(), 'pause');
  const close = isPadMenuButton(start) ? 'B' : `${padButtonLabel(start)} or B`;
  const hint = el('p', undefined, `The match goes on while this is open. ${close} closes it.`);
  hint.id = 'onlineLeaveHint';
  const stay = button('onlineStay', 'Stay', onStay);
  let armed = false;
  const leave = button('onlineLeaveNow', 'Leave', (e) => {
    if (armed) {
      if (e.detail > 1) return; // the second half of a double-click is not an answer
      onLeave();
      return;
    }
    armed = true;
    leave.textContent = 'Really leave?';
  });
  leave.setAttribute('aria-live', 'polite');
  root.append(title, hint, stay, leave);
  return { root, stay };
}

export function createPadLeave(screen: HTMLElement, onLeave: () => void): PadLeave {
  let prompt: Prompt | undefined;
  let returnTo: Element | null = null;
  let raf: number | undefined;
  let pausePressed = createPadPress(pauseDown);

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Tab' && prompt) {
      // aria-modal: Tab stays on the two buttons, not on to the page behind.
      e.preventDefault();
      const buttons = [...prompt.root.querySelectorAll('button')];
      const at = buttons.findIndex((b) => b === document.activeElement);
      buttons[at < 0 ? 0 : (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      return;
    }
    if (e.key !== 'Escape') return;
    // Taken before the router's Back, which would leave the match.
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) close();
  };
  const close = (): void => {
    if (!prompt) return;
    document.removeEventListener('keydown', onKey, true);
    prompt.root.remove();
    prompt = undefined;
    if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus();
    returnTo = null;
  };
  const open = (): void => {
    returnTo = document.activeElement;
    prompt = buildPrompt(close, () => { close(); onLeave(); });
    document.body.append(prompt.root);
    document.addEventListener('keydown', onKey, true);
    prompt.stay.focus({ focusVisible: true });
  };
  const stop = (): void => {
    if (raf !== undefined) cancelAnimationFrame(raf);
    raf = undefined;
    close();
  };
  const poll = (): void => {
    // The screen was left without a last show() (teardown removes it).
    if (!screen.isConnected) {
      stop();
      return;
    }
    raf = requestAnimationFrame(poll);
    const pads = listPads();
    if (!pausePressed(pads, firstPad(pads)) || screenCovered()) return;
    if (!prompt) open();
    // A pause button rebound to a menu button works the prompt while it is up.
    else if (!isPadMenuButton(padButtonFor(getPadOverrides(), 'pause'))) close();
  };

  return {
    get isOpen() {
      return prompt !== undefined;
    },
    watch(live) {
      if (!live) {
        stop();
        return;
      }
      if (raf !== undefined || typeof requestAnimationFrame !== 'function' || typeof navigator.getGamepads !== 'function') return;
      pausePressed = createPadPress(pauseDown); // a button still held from the pick is not a press
      raf = requestAnimationFrame(poll);
    },
  };
}
