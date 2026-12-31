import { el } from '../dom';

/** Appended to a controls status line when storage refused the change. */
export const NOT_SAVED_NOTE = ' Not saved: it applies this session only.';

/**
 * A `keyBindingTable` with a screen-reader-only caption and, when `headers` is given, a `<thead>` row of
 * `scope="col"` headers. Shared leaf: key-bindings and the lazily loaded pad-bindings-section must not import each other.
 */
export function bindingTable(caption: string, headers?: readonly string[]): HTMLTableElement {
  const table = el('table', 'keyBindingTable');
  table.append(el('caption', 'srOnly', caption));
  if (headers) {
    const head = el('tr');
    for (const h of headers) {
      const th = el('th', undefined, h);
      th.scope = 'col';
      head.append(th);
    }
    const thead = el('thead');
    thead.append(head);
    table.append(thead);
  }
  return table;
}

/**
 * Writes the words of freshly built rows into the rows on screen. The buttons themselves stay, so keyboard focus does, and a
 * button waiting for a press keeps its prompt.
 */
export function relabelRows(body: Element, fresh: readonly Element[]): void {
  fresh.forEach((row, i) => {
    const old = body.children[i];
    old?.querySelector('th')?.replaceChildren(...(row.querySelector('th')?.childNodes ?? []));
    const buttons = old?.querySelectorAll('button');
    row.querySelectorAll('button').forEach((next, j) => {
      const button = buttons?.[j];
      if (!button || button.classList.contains('keyCapturing')) return;
      button.replaceChildren(...next.childNodes);
      button.setAttribute('aria-label', next.getAttribute('aria-label') ?? '');
    });
  });
}
