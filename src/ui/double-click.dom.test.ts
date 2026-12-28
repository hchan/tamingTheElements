// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROUTE_NAMES, startRouter, type ScreenTable } from './router';
import type { ScreenFactory } from './screens/screen';

/** A double-click whose first half changes the screen must not press what has appeared under the pointer. Through the real router. */
let root: HTMLElement;
let stop: (() => void) | undefined;

beforeEach(() => {
  window.location.hash = '';
  const empty: ScreenFactory = () => ({ mount: () => undefined, unmount: () => undefined });
  root = document.createElement('div');
  document.body.append(root);
  stop = startRouter(root, Object.fromEntries(ROUTE_NAMES.map((n) => [n, empty])) as unknown as ScreenTable);
});
afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

/** A button that counts its clicks. */
function button(): { el: HTMLButtonElement; count: () => number } {
  const el = document.createElement('button');
  let n = 0;
  el.addEventListener('click', () => { n++; });
  root.append(el);
  return { el, count: () => n };
}
/** `detail` is the browser's click count: 2 for the second half of a double-click, 0 for a key or a pad. */
const click = (el: Element, detail: number): void => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })); };

describe('the second half of a double-click', () => {
  it('does not press a different button from the first half', () => {
    const smash = button();
    const next = button();
    smash.el.addEventListener('click', () => { smash.el.remove(); });
    click(smash.el, 1);
    click(next.el, 2);
    click(next.el, 3);
    expect(next.count()).toBe(0);
    click(next.el, 1);
    expect(next.count()).toBe(1);
  });

  it('still presses the same button twice, and leaves keys and pads alone', () => {
    const same = button();
    const inner = document.createElement('span');
    same.el.append(inner);
    click(inner, 1);
    click(same.el, 2);
    expect(same.count()).toBe(2);
    const other = button();
    click(other.el, 0);
    expect(other.count()).toBe(1);
  });

  it('still presses a button that its own click has redrawn', () => {
    let picks = 0;
    const draw = (): void => {
      const row = document.createElement('button');
      row.id = 'hero-1';
      row.addEventListener('click', () => { picks++; draw(); });
      root.replaceChildren(row);
    };
    draw();
    for (const n of [1, 2]) root.querySelectorAll('#hero-1').forEach((row) => { click(row, n); });
    expect(picks).toBe(2);
  });

  it('still toggles a checkbox twice through its label', () => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    let changes = 0;
    box.addEventListener('change', () => { changes++; });
    label.append(box, 'Sound');
    root.append(label);
    click(label, 1);
    click(label, 2);
    expect(changes).toBe(2);
  });
});
