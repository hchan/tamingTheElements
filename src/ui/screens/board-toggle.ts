import { el } from '../dom';

/** What the Board toggle needs to draw (structurally `BoardMenuOption` from src/game/app/board-menu-option.ts; null while the flag is off). */
export interface BoardToggleSpec {
  readonly id: string;
  readonly label: string;
  readonly sub: string;
}

/**
 * The Board toggle: a labelled native checkbox (reachable by Tab, flipped with Space) with a one-line description. It has no `name`, so
 * it stays out of FormData; read it with `isBoardOn`. Existing menu classes only.
 */
export function boardToggleRow(spec: BoardToggleSpec, on: boolean): HTMLElement {
  const row = el('div', 'settingsOption');
  row.id = 'boardToggleRow';
  const box = el('input');
  box.type = 'checkbox';
  box.id = spec.id;
  box.checked = on;
  // Keep the picker's own change handler (hero sync) from seeing this field.
  box.addEventListener('change', (e) => {
    e.stopPropagation();
  });
  const lab = el('label', undefined, spec.label);
  lab.htmlFor = spec.id;
  const sub = el('p', 'heroHint', spec.sub);
  sub.id = `${spec.id}Sub`;
  box.setAttribute('aria-describedby', sub.id);
  row.append(box, ' ', lab, sub);
  return row;
}

/** The toggle's current state, or undefined when it is not on the page (flag off). */
export function isBoardOn(root: ParentNode, spec: BoardToggleSpec | null | undefined): boolean | undefined {
  if (!spec) return undefined;
  return root.querySelector<HTMLInputElement>(`#${spec.id}`)?.checked ?? false;
}
