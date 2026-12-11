import { el } from '../dom';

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
