// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { arcadePickView, type PickValues } from './arcade-versus';
import { tourPickView } from './tour';
import { boardToggleRow, isBoardOn } from './board-toggle';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
const LEVELS = [{ value: '1', label: 'Level 1' }];
// Mirrors boardMenuOption (src/game/app/board-menu-option.ts, covered by its own test); ui may not import game/app.
const boardMenuOption = (f: { boardMenu: boolean }, screen: 'versus' | 'tour'): { id: string; label: string; sub: string } | null =>
  f.boardMenu ? { id: 'boardToggle', label: 'Board', sub: screen === 'versus' ? 'Move heroes on a board; each clash is a fight' : 'Play the tour as turns on a board' } : null;
const on = { boardMenu: true };
const off = { boardMenu: false };

const versus = (flags: { boardMenu: boolean }, onStart: (v: PickValues) => void = vi.fn(), board?: boolean): HTMLElement => {
  const page = arcadePickView({
    races: RACES,
    levels: LEVELS,
    current: {
      player: 'sindarosa', enemy: 'rokcore', level: '1', size: '1', mode: 'ai',
      partner: 'rokcore', partner2: 'lavax', enemyPartner: 'rokcore', enemyPartner2: 'lavax',
      ...(board === undefined ? {} : { board }),
    },
    onStart,
    boardOption: boardMenuOption(flags, 'versus'),
  });
  document.body.append(page);
  return page;
};
const tour = (flags: { boardMenu: boolean }, onStart: Parameters<typeof tourPickView>[0]['onStart'] = vi.fn()): HTMLElement => {
  const page = tourPickView({ races: RACES, current: ['sindarosa', 'rokcore', 'lavax'], onStart, boardOption: boardMenuOption(flags, 'tour') });
  document.body.append(page);
  return page;
};
const box = (): HTMLInputElement | null => document.getElementById('boardToggle') as HTMLInputElement | null;
const BANNED = /classic|arcade|ruleset|capture/i;

describe('Board toggle', () => {
  it('is hidden on Versus and World Tour with the flag off', () => {
    versus(off);
    expect(box()).toBeNull();
    document.body.replaceChildren();
    tour(off);
    expect(box()).toBeNull();
  });

  it('is visible, labelled and keyboard reachable with the flag on', () => {
    for (const mk of [versus, tour]) {
      mk(on);
      const b = box();
      expect(b).not.toBeNull();
      expect(b?.type).toBe('checkbox');
      expect(b?.tabIndex).toBe(0);
      expect(b?.disabled).toBe(false);
      expect(document.querySelector('label[for="boardToggle"]')?.textContent).toBe('Board');
      document.body.replaceChildren();
    }
  });

  it('wires the label as accessible name, describedby to the sub line, and flips on click', () => {
    for (const mk of [versus, tour]) {
      mk(on);
      const b = box() as HTMLInputElement;
      const lab = document.querySelector<HTMLLabelElement>('label[for="boardToggle"]');
      expect(lab?.htmlFor).toBe(b.id);
      expect(lab?.control).toBe(b);
      expect(b.labels?.[0]?.textContent).toBe('Board');
      const descId = b.getAttribute('aria-describedby');
      expect(descId).toBe('boardToggleSub');
      const desc = document.getElementById(descId ?? '');
      expect(desc?.textContent).toMatch(/board/i);
      expect(desc?.textContent.length).toBeGreaterThan(0);
      expect(document.getElementById('boardToggleRow')?.contains(desc)).toBe(true);
      expect(b.tabIndex).toBe(0);
      expect(b.checked).toBe(false);
      b.click();
      expect(b.checked).toBe(true);
      b.click();
      expect(b.checked).toBe(false);
      document.body.replaceChildren();
    }
  });

  it('carries board in PickValues on Versus', () => {
    const start = vi.fn();
    const page = versus(on, start);
    page.querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).toMatchObject({ board: false });
    start.mockClear();
    (box() as HTMLInputElement).click();
    page.querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).toMatchObject({ board: true });
  });

  it('starts from the remembered value and omits board with the flag off', () => {
    versus(on, vi.fn(), true);
    expect(box()?.checked).toBe(true);
    document.body.replaceChildren();
    const start = vi.fn();
    versus(off, start).querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).not.toHaveProperty('board');
  });

  it('carries board on the World Tour start', () => {
    const start = vi.fn();
    const page = tour(on, start);
    (box() as HTMLInputElement).click();
    page.querySelector('form')?.requestSubmit();
    expect(start.mock.calls[0]?.[0]).toMatchObject({ hero1: 'sindarosa', board: true });
  });

  it('shows no banned words in the toggle copy', () => {
    for (const mk of [versus, tour]) {
      mk(on);
      const row = document.getElementById('boardToggleRow');
      expect(row?.textContent).not.toMatch(BANNED);
      document.body.replaceChildren();
    }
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
