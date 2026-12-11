/** Appends a button to document.body (optionally disabled, optionally labelled) and returns it; shared by the DOM navigation tests. */
export function bodyButton(disabled = false, label?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = disabled;
  if (label !== undefined) b.textContent = label;
  document.body.append(b);
  return b;
}

/** Returns the button with the given id; throws `no button <id>` when missing or not a button. */
export function buttonById(id: string): HTMLButtonElement {
  const b = document.getElementById(id);
  if (!(b instanceof HTMLButtonElement)) throw new Error(`no button ${id}`);
  return b;
}

/** Dispatches a cancelable, bubbling keydown on window and returns the event (so tests can read defaultPrevented). */
export function keydownOnWindow(code: string, repeat = false): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { code, repeat, cancelable: true, bubbles: true });
  window.dispatchEvent(e);
  return e;
}
