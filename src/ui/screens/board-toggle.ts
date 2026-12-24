import { el } from '../dom';

/** What the Board toggle needs to draw (structurally `BoardMenuOption` from src/game/app/board-menu-option.ts). */
export interface BoardToggleSpec {
  readonly id: string;
  readonly label: string;
  readonly sub: string;
}

/**
 * The Board toggle: a labelled native checkbox (reachable by Tab, flipped with Space) with a one-line description, laid out like the
 * other Versus option rows (label column, then the control; picker-compact.css). It has no `name`, so it stays out of FormData; read it
 * with `isBoardOn`.
 */
export function boardToggleRow(spec: BoardToggleSpec, on: boolean): HTMLElement {
  const row = el('div', 'settingsOption vsControl');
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
  const sub = el('span', undefined, spec.sub);
  sub.id = `${spec.id}Sub`;
  box.setAttribute('aria-describedby', sub.id);
  const body = el('span', 'vsBoardBody');
  body.append(box, sub);
  row.append(lab, body);
  return row;
}

/** The toggle's current state, or undefined when the screen shows none. */
export function isBoardOn(root: ParentNode, spec: BoardToggleSpec | null | undefined): boolean | undefined {
  if (!spec) return undefined;
  return root.querySelector<HTMLInputElement>(`#${spec.id}`)?.checked ?? false;
}
