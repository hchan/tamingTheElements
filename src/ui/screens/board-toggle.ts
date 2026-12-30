import { el } from '../dom';

/** What the Board toggle needs to draw (structurally `BoardMenuOption` from src/game/app/board-menu-option.ts). */
export interface BoardToggleSpec {
  readonly id: string;
  readonly label: string;
  readonly sub: string;
  /** Replaces `sub` while ticked. */
  readonly subOn: string;
  /** A saved game is waiting: ticking opens it, so none of the screen's choices count, the AI level included. */
  readonly resumes?: boolean;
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
  const lab = el('label', undefined, spec.label);
  lab.htmlFor = spec.id;
  const sub = el('span', undefined, on ? spec.subOn : spec.sub);
  sub.id = `${spec.id}Sub`;
  // Runs before the form's change handler, which locks or unlocks the other choices.
  box.addEventListener('change', () => {
    sub.textContent = box.checked ? spec.subOn : spec.sub;
  });
  box.setAttribute('aria-describedby', sub.id);
  const body = el('span', 'vsBoardBody');
  body.append(box, sub);
  row.append(lab, body);
  return row;
}

/**
 * The saved Board game changed in another tab: `spec` (the one the row was built with) takes `next`'s words, and the form
 * locks or unlocks its choices. The keyboard goes to the toggle only when its own control just went out of use.
 */
export function redrawBoardLine(page: ParentNode, spec: BoardToggleSpec, next: BoardToggleSpec): void {
  const box = page.querySelector<HTMLInputElement>(`#${spec.id}`);
  const sub = page.querySelector(`#${spec.id}Sub`);
  if (!box || !sub) return;
  const held = document.activeElement;
  Object.assign(spec, { resumes: false }, next);
  sub.textContent = box.checked ? spec.subOn : spec.sub;
  box.form?.dispatchEvent(new Event('change'));
  if (held instanceof HTMLElement && box.form?.contains(held) && held.closest('[data-locked]')) box.focus();
}

/** What a screen reader hears when the toggle flips. */
export function boardAnnouncement(spec: BoardToggleSpec, on: boolean): string {
  if (!on) return 'Board off. Your choices are back.';
  return `Board on. ${spec.subOn}. ${spec.resumes === true ? 'The choices here are not used.' : 'Only the AI level still counts.'}`;
}

/** The toggle's current state, or undefined when the screen shows none. */
export function isBoardOn(root: ParentNode, spec: BoardToggleSpec | null | undefined): boolean | undefined {
  if (!spec) return undefined;
  return root.querySelector<HTMLInputElement>(`#${spec.id}`)?.checked ?? false;
}
