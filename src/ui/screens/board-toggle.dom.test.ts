// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { arcadePickView, type PickValues } from './arcade-versus';
import { boardToggleRow, isBoardOn } from './board-toggle';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
const LEVELS = [{ value: '1', label: 'Level 1' }, { value: '2', label: 'Level 2' }];
// Mirrors BOARD_MENU_OPTION (src/game/app/board-menu-option.ts, covered by its own test); ui may not import game/app.
const SPEC = { id: 'boardToggle', label: 'Board', sub: 'Move heroes on a board; each clash is a fight', subOn: 'Random heroes; you face the computer' };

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

const CHOICE_ROWS = ['arcadeMode', 'arcadeSize', 'arcadeHandicap', 'arcadeStage'];
const value = (id: string): string => (document.getElementById(id) as HTMLSelectElement).value;
const radios = (id: string): HTMLButtonElement[] => [...(document.getElementById(id)?.parentElement?.querySelectorAll<HTMLButtonElement>('button.vsSegment') ?? [])];
const radio = (id: string, v: string): HTMLButtonElement => radios(id).find((b) => b.dataset['value'] === v) as HTMLButtonElement;
const start = (): HTMLButtonElement => document.getElementById('arcadeStart') as HTMLButtonElement;
const random = (): HTMLButtonElement => document.getElementById('arcadeRandom') as HTMLButtonElement;
const tick = (): void => { (box() as HTMLInputElement).click(); };
const inertParts = (): boolean[] => ['.vsSide1', '.heroGrid', '.vsSide2'].map((q) => document.querySelector(q)?.closest('[inert]') !== null);
const status = (): string => document.querySelector('.vsStage [role="status"]')?.textContent ?? '';

describe('ticked Board locks the choices a board run ignores', () => {
  it('disables the option rows and Random, and takes the team stacks and hero grid out of reach', () => {
    versus(SPEC);
    tick();
    for (const id of CHOICE_ROWS) {
      expect(radios(id).length, id).toBeGreaterThan(0);
      expect(radios(id).every((b) => b.disabled), id).toBe(true);
    }
    expect(random().disabled).toBe(true);
    expect(inertParts()).toEqual([true, true, true]);
    expect((box() as HTMLInputElement).disabled).toBe(false);
    expect(start().disabled).toBe(false);
    expect(document.querySelector('a[href="#main"]')?.closest('[inert]')).toBeNull();
  });

  it('keeps the AI level choosable and sends it, also with two players chosen', () => {
    const onStart = vi.fn();
    const page = versus(SPEC, onStart);
    radio('arcadeMode', 'local').click();
    const levelRow = (): HTMLElement => document.getElementById('arcadeLevel')?.closest('.settingsOption') as HTMLElement;
    expect(levelRow().style.display).toBe('none');
    tick();
    expect(levelRow().style.display).toBe('');
    expect(radios('arcadeLevel').some((b) => b.disabled)).toBe(false);
    radio('arcadeLevel', '2').click();
    page.querySelector('form')?.requestSubmit();
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({ board: true, level: '2' });
    tick();
    expect(levelRow().style.display).toBe('none');
  });

  it('says what happens, announces it and calls the button Start', () => {
    versus(SPEC);
    tick();
    expect(document.getElementById('boardToggleSub')?.textContent).toBe(SPEC.subOn);
    expect(start().textContent).toBe('Start');
    expect(status()).toBe(`Board on. ${SPEC.subOn}. Only the AI level still counts.`);
    for (const id of ['arcadeStageHint', 'arcadeTeamHint', 'arcadeFightHint']) expect(document.getElementById(id)?.hidden, id).toBe(true);
    // The strip around the hints goes too, or an empty bar is left under the grid.
    expect(document.querySelector<HTMLElement>('.vsHints')?.hidden).toBe(true);
    tick();
    expect(document.getElementById('boardToggleSub')?.textContent).toBe(SPEC.sub);
    expect(start().textContent).toBe('Fight!');
    expect(status()).toBe('Board off. Your choices are back.');
    expect(document.querySelector<HTMLElement>('.vsHints')?.hidden).toBe(false);
  });

  it('gives the earlier choices back when unticked', () => {
    versus(SPEC);
    radio('arcadeSize', '2').click();
    radio('arcadeStage', 'fire').click();
    const before = CHOICE_ROWS.map(value);
    const heroes = ['arcadePlayer', 'arcadePartner', 'arcadeEnemy'].map(value);
    tick();
    radio('arcadeSize', '3').click();
    tick();
    expect(CHOICE_ROWS.map(value)).toEqual(before);
    expect(['arcadePlayer', 'arcadePartner', 'arcadeEnemy'].map(value)).toEqual(heroes);
    expect(radio('arcadeSize', '2').getAttribute('aria-checked')).toBe('true');
    for (const id of CHOICE_ROWS) expect(radios(id).some((b) => b.disabled), id).toBe(false);
    expect(random().disabled).toBe(false);
    expect(inertParts()).toEqual([false, false, false]);
  });

  it('ignores the picker keys while ticked', () => {
    versus(SPEC);
    tick();
    const cursor = (): number => [...document.querySelectorAll('.heroTile')].findIndex((t) => t.classList.contains('vsCursor1'));
    const before = cursor();
    const heroes = value('arcadePlayer');
    for (const code of ['KeyD', 'KeyE', 'KeyQ']) document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    expect(cursor()).toBe(before);
    expect(value('arcadePlayer')).toBe(heroes);
    tick();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true }));
    expect(cursor()).not.toBe(before);
  });

  it('does not show its own AI level beside a saved game that keeps another', () => {
    versus({ ...SPEC, subOn: 'Your saved game resumes (Hard AI)', resumes: true } as typeof SPEC);
    const levelRow = (): HTMLElement => document.getElementById('arcadeLevel')?.closest('.settingsOption') as HTMLElement;
    expect(levelRow().style.display).toBe('');
    tick();
    expect(levelRow().style.display).toBe('none');
    tick();
    expect(levelRow().style.display).toBe('');
    expect(value('arcadeLevel')).toBe('1');
  });

  it('starts with an empty hero slot, which still blocks the fight when unticked', () => {
    const onStart = vi.fn();
    const page = versus(SPEC, onStart);
    const player = document.getElementById('arcadePlayer') as HTMLSelectElement;
    player.value = '';
    player.dispatchEvent(new Event('change', { bubbles: true }));
    expect(start().disabled).toBe(true);
    page.querySelector('form')?.requestSubmit();
    expect(onStart).not.toHaveBeenCalled();
    tick();
    expect(start().disabled).toBe(false);
    page.querySelector('form')?.requestSubmit();
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({ board: true });
    tick();
    expect(start().disabled).toBe(true);
  });

  it('describes the computer side and hides the two-player key sheet when two players were chosen', () => {
    versus(SPEC);
    radio('arcadeMode', 'local').click();
    tick();
    expect(document.getElementById('arcadeIntro')?.textContent).toMatch(/^Fight the computer\./);
    expect(document.getElementById('arcadeLocalHelp')?.hidden).toBe(true);
    tick();
    expect(document.getElementById('arcadeIntro')?.textContent).toMatch(/^Two players, same screen\./);
    expect(document.getElementById('arcadeLocalHelp')?.hidden).toBe(false);
  });
});

describe('isBoardOn', () => {
  const spec = { id: 'boardOnBox', label: 'Board', sub: 'sub', subOn: 'on' };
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
