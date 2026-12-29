// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { teamStack } from './team-stack';

afterEach(() => { document.body.replaceChildren(); });

const hero = { id: 'pax', name: 'Pax', abilities: [], assist: 'Assist: Pressure', assistVariants: 2 };

function make() {
  const onRowRemove = vi.fn();
  const onAssist = vi.fn();
  const s = teamStack({
    side: 'P1', aimed: false, ready: false, onRowClick: vi.fn(), onRowRemove, onAssist,
    rows: [{ state: 'mine', hero, id: 'roster-player' }],
  });
  document.body.append(s.el);
  const row = s.el.querySelector<HTMLButtonElement>('.tsRow');
  const pick = s.el.querySelector<HTMLButtonElement>('.tsAssistPick');
  if (!row || !pick || pick.disabled) throw new Error('missing row or assist picker');
  return { row, pick, onRowRemove, onAssist };
}

function press(target: Element, key: string, mods: KeyboardEventInit = {}): boolean {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods });
  target.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('team rows leave browser shortcuts alone', () => {
  it.each([
    ['Alt+Left', 'ArrowLeft', { altKey: true }],
    ['Alt+Right', 'ArrowRight', { altKey: true }],
    ['Cmd+Left', 'ArrowLeft', { metaKey: true }],
    ['Ctrl+Right', 'ArrowRight', { ctrlKey: true }],
  ])('%s on the assist picker changes nothing and is not blocked', (_name, key, mods) => {
    const t = make();
    expect(press(t.pick, key, mods)).toBe(false);
    expect(t.onAssist).not.toHaveBeenCalled();
  });

  it.each([
    ['Ctrl+Shift+Delete', 'Delete', { ctrlKey: true, shiftKey: true }],
    ['Cmd+Shift+Delete', 'Delete', { metaKey: true, shiftKey: true }],
    ['Cmd+Backspace', 'Backspace', { metaKey: true }],
    ['Alt+Backspace', 'Backspace', { altKey: true }],
  ])('%s on a picked row keeps the hero and is not blocked', (_name, key, mods) => {
    const t = make();
    expect(press(t.row, key, mods)).toBe(false);
    expect(t.onRowRemove).not.toHaveBeenCalled();
  });

  it('the bare keys still work', () => {
    const t = make();
    expect(press(t.pick, 'ArrowRight')).toBe(true);
    expect(t.onAssist).toHaveBeenCalledTimes(1);
    expect(press(t.row, 'Delete')).toBe(true);
    expect(t.onRowRemove).toHaveBeenCalledWith(0);
  });
});
