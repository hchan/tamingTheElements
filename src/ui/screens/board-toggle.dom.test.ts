// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { arcadePickView, type PickValues } from './arcade-versus';
import { boardToggleRow, isBoardOn } from './board-toggle';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
const LEVELS = [{ value: '1', label: 'Level 1' }];
// Mirrors BOARD_MENU_OPTION (src/game/app/board-menu-option.ts, covered by its own test); ui may not import game/app.
const SPEC = { id: 'boardToggle', label: 'Board', sub: 'Move heroes on a board; each clash is a fight' };

const versus = (spec: typeof SPEC | null, onStart: (v: PickValues) => void = vi.fn(), board?: boolean): HTMLElement => {
  const page = arcadePickView({
    races: RACES,
    levels: LEVELS,
    current: {
      player: 'sindarosa', enemy: 'rokcore', level: '1', size: '1', mode: 'ai',
      partner: 'rokcore', partner2: 'lavax', enemyPartner: 'rokcore', enemyPartner2: 'lavax',
      ...(board === undefined ? {} : { board }),
    },
    onStart,
    boardOption: spec,
  });
  document.body.append(page);
  return page;
};
const box = (): HTMLInputElement | null => document.getElementById('boardToggle') as HTMLInputElement | null;
const BANNED = /classic|arcade|ruleset|capture/i;

describe('Board toggle', () => {
  it('is absent when the screen passes no option', () => {
    versus(null);
    expect(box()).toBeNull();
  });

  it('is a labelled, unticked, keyboard reachable checkbox described by its line, and flips on click', () => {
    versus(SPEC);
    const b = box() as HTMLInputElement;
    expect(b.type).toBe('checkbox');
    expect(b.tabIndex).toBe(0);
    expect(b.disabled).toBe(false);
    const lab = document.querySelector<HTMLLabelElement>('label[for="boardToggle"]');
    expect(lab?.control).toBe(b);
    expect(b.labels?.[0]?.textContent).toBe('Board');
    expect(b.getAttribute('aria-describedby')).toBe('boardToggleSub');
    expect(document.getElementById('boardToggleSub')?.textContent).toBe(SPEC.sub);
    expect(document.getElementById('boardToggleRow')?.contains(document.getElementById('boardToggleSub'))).toBe(true);
    expect(b.checked).toBe(false);
    b.click();
    expect(b.checked).toBe(true);
    b.click();
    expect(b.checked).toBe(false);
  });

  it('sits last in the options grid, beside the other option rows', () => {
    versus(SPEC);
    expect(document.getElementById('arcadeOptsGrid')?.lastElementChild?.id).toBe('boardToggleRow');
    expect(document.getElementById('boardToggleRow')?.classList.contains('vsControl')).toBe(true);
  });

  it('carries board in PickValues on Versus', () => {
    const start = vi.fn();
    const page = versus(SPEC, start);
    page.querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).toMatchObject({ board: false });
    start.mockClear();
    (box() as HTMLInputElement).click();
    page.querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).toMatchObject({ board: true });
  });

  it('starts from the remembered value and omits board without the toggle', () => {
    versus(SPEC, vi.fn(), true);
    expect(box()?.checked).toBe(true);
    document.body.replaceChildren();
    const start = vi.fn();
    versus(null, start).querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).not.toHaveProperty('board');
  });

  it('shows no banned words in the toggle copy', () => {
    versus(SPEC);
    expect(document.getElementById('boardToggleRow')?.textContent).not.toMatch(BANNED);
  });
});

describe('isBoardOn', () => {
  const spec = { id: 'boardOnBox', label: 'Board', sub: 'sub' };
  it('is undefined without a spec', () => {
    expect(isBoardOn(document, null)).toBeUndefined();
    expect(isBoardOn(document, undefined)).toBeUndefined();
  });
  it('is false when the element is missing', () => { expect(isBoardOn(document, spec)).toBe(false); });
  it('reads the checkbox state', () => {
    document.body.append(boardToggleRow(spec, true));
    expect(isBoardOn(document, spec)).toBe(true);
    (document.getElementById(spec.id) as HTMLInputElement).checked = false;
    expect(isBoardOn(document, spec)).toBe(false);
  });
});
