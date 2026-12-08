/** Appends a button to document.body (optionally disabled, optionally labelled) and returns it; shared by the DOM navigation tests. */
export function bodyButton(disabled = false, label?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = disabled;
  if (label !== undefined) b.textContent = label;
  document.body.append(b);
  return b;
}
