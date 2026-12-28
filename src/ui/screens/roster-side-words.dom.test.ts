// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { rosterView } from './roster-view';

/** The lines the hero picker says are built around a side's name, so the name has to fit where it lands. */

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'lavax', 'rokcore', 'curomo', 'pax'] as CharacterId[];

function select(value: string, values: readonly string[] = RACES): HTMLSelectElement {
  const s = document.createElement('select');
  for (const v of ['', ...values]) {
    const o = document.createElement('option');
    o.value = v;
    s.append(o);
  }
  s.value = value;
  return s;
}

function picker(mode: 'ai' | 'local', fight: () => void = () => undefined) {
  const fields = {
    mode: select(mode, ['ai', 'local']),
    player: select('sindarosa'),
    enemy: select('rokcore'),
    enemy2: select('pax'),
  };
  const view = rosterView({
    races: RACES,
    fields: () => fields,
    sides: [['player'], ['enemy', 'enemy2']],
    changed: () => undefined,
    fight,
  });
  document.body.append(view.node);
  view.refresh();
  const tile = (hero: string): void => view.node.querySelector<HTMLElement>(`.heroTile[data-hero="${hero}"]`)?.click();
  const row = (name: string): void => view.node.querySelector<HTMLElement>(`#roster-${name}`)?.click();
  const key = (code: string): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  };
  const live = (): string => view.node.querySelector('[role=status]')?.textContent ?? '';
  return { view, fields, tile, row, key, live };
}

describe('who the hero picker is talking about', () => {
  it.each([
    ['ai', 'player', 'Next pick goes to you.'],
    ['ai', 'enemy', 'Next pick goes to the computer.'],
    ['local', 'player', 'Next pick goes to Player 1.'],
    ['local', 'enemy', 'Next pick goes to Player 2.'],
  ] as const)('%s mode, %s row: %s', (mode, name, line) => {
    const p = picker(mode);
    p.row(name);
    expect(p.live()).toBe(line);
  });

  it.each([
    ['ai', 'The computer picked Pax for slot 2. Aim is back on you.'],
    ['local', 'Player 2 picked Pax for slot 2. Aim is back on Player 1.'],
  ] as const)('%s mode, the other side is filled: %s', (mode, line) => {
    const p = picker(mode);
    p.row('enemy');
    p.tile('curomo');
    p.tile('pax');
    expect(p.live()).toBe(line);
  });

  it.each([
    ['ai', 'enemy', "Curomo is already on the computer's team"],
    ['ai', 'player', 'Curomo is already on your team'],
    ['local', 'enemy', "Curomo is already on Player 2's team"],
    ['local', 'player', "Curomo is already on Player 1's team"],
  ] as const)('%s mode, a hero clicked twice for the %s side: %s', (mode, name, line) => {
    const p = picker(mode);
    p.row(name);
    p.tile('curomo');
    // The player's one-hero team keeps the aim, so the second click lands on the same side.
    p.tile('curomo');
    expect(p.live()).toBe(line);
  });

});

describe('a Ready mark is given for one kind of fight', () => {
  const marks = (p: ReturnType<typeof picker>): number => p.view.node.querySelectorAll('.tsIsReady').length;
  const setMode = (p: ReturnType<typeof picker>, mode: 'ai' | 'local'): void => {
    p.fields.mode.value = mode;
    p.view.refresh();
  };

  it('readied as Player 1, then set against the computer: no mark is left, and cancel empties the slot', () => {
    const p = picker('local');
    p.tile('lavax');
    p.key('Space');
    expect(p.live()).toBe('Player 1 is ready.');
    expect(marks(p)).toBe(1);
    setMode(p, 'ai');
    expect(marks(p)).toBe(0);
    p.key('KeyQ');
    expect(p.live()).toBe('Slot 1 is empty again.');
  });

  it('Player 2 readied, then Computer and back: one Ready from Player 1 does not start the fight', () => {
    const fight = vi.fn();
    const p = picker('local', fight);
    p.tile('lavax');
    p.row('enemy');
    p.tile('curomo');
    p.tile('pax');
    p.key('KeyU');
    expect(p.live()).toBe('Player 2 is ready.');
    setMode(p, 'ai');
    setMode(p, 'local');
    p.key('Space');
    expect(p.live()).toBe('Player 1 is ready.');
    expect(fight).not.toHaveBeenCalled();
    p.key('KeyU');
    expect(fight).toHaveBeenCalledTimes(1);
  });

  it('a change that keeps two players keeps the mark', () => {
    const p = picker('local');
    p.tile('lavax');
    p.key('Space');
    p.view.refresh();
    expect(marks(p)).toBe(1);
  });
});
