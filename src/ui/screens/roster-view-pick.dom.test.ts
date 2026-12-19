// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { rosterView } from './roster-view';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'lavax', 'rokcore', 'curomo'] as CharacterId[];

function select(values: readonly string[], disabled = false): HTMLSelectElement {
  const s = document.createElement('select');
  s.disabled = disabled;
  for (const v of ['', ...values]) {
    const o = document.createElement('option');
    o.value = v;
    s.append(o);
  }
  return s;
}

function setup(over: { mode?: string; fight?: () => void; rng?: () => number } = {}) {
  const mode = select(['ai', 'local']);
  mode.value = over.mode ?? 'ai';
  const fields = { mode, player: select(RACES), enemy: select(RACES) };
  fields.player.value = 'sindarosa';
  fields.enemy.value = 'rokcore';
  const changed = vi.fn();
  const view = rosterView({
    races: RACES,
    fields: () => fields,
    sides: [['player'], ['enemy']],
    changed,
    fight: over.fight ?? (() => undefined),
    ...(over.rng ? { rng: over.rng } : {}),
  });
  document.body.append(view.node);
  view.refresh();
  const tiles = (): HTMLButtonElement[] => [...view.node.querySelectorAll<HTMLButtonElement>('.heroTile')];
  const live = (): string => view.node.querySelector('[role=status]')?.textContent ?? '';
  return { view, fields, changed, tiles, live };
}

describe('rosterView picking', () => {
  it('starts with suggested heroes counted as filled and nothing announced', () => {
    const { view, live } = setup();
    expect(view.empties()).toBe(0);
    expect(live()).toBe('');
  });

  it('clicking a tile writes the hero into the aimed select, tells the form and announces it', () => {
    const { tiles, fields, changed, live } = setup();
    const lavax = tiles().find((t) => t.dataset['hero'] === 'lavax');
    lavax?.click();
    expect(fields.player.value).toBe('lavax');
    expect(changed).toHaveBeenCalled();
    expect(live()).toMatch(/^You picked .+ for slot 1\./);
    expect(fields.enemy.value).toBe('rokcore');
  });

  it('after the computer slot is filled the aim returns to Player 1 and says so', () => {
    const { tiles, fields, live, view } = setup();
    // Fill Player 1 first, then aim the computer team by clicking its stack row.
    tiles().find((t) => t.dataset['hero'] === 'lavax')?.click();
    view.node.querySelector<HTMLElement>('#roster-enemy')?.click();
    expect(live()).toBe('Next pick goes to The computer.');
    tiles().find((t) => t.dataset['hero'] === 'curomo')?.click();
    expect(fields.enemy.value).toBe('curomo');
    expect(live()).toMatch(/Aim is back on You\.$/);
  });

  it('clicking a picked row removes the pick, announces it and clears the select', () => {
    const { tiles, fields, live, view } = setup();
    tiles().find((t) => t.dataset['hero'] === 'lavax')?.click();
    view.node.querySelector<HTMLElement>('#roster-player')?.click();
    expect(live()).toMatch(/removed from slot 1\.$/);
    expect(fields.player.value).toBe('');
    expect(view.empties()).toBe(1);
  });

  it('randomAimed fills the aimed team from the injected rng and tells the form', () => {
    const { view, fields, changed } = setup({ rng: () => 0 });
    // Free the slot first so there is something for Random to fill.
    view.node.querySelector<HTMLElement>('#roster-player')?.click();
    changed.mockClear();
    // A suggestion is not "mine", so clicking it only aims; Random then locks a hero.
    view.randomAimed();
    expect(RACES).toContain(fields.player.value);
    expect(changed).toHaveBeenCalled();
  });

  it('confirm adopts a hero set through the hidden select as picked', () => {
    const { view, fields } = setup();
    fields.player.value = 'curomo';
    view.confirm('player');
    view.refresh();
    const row = view.node.querySelector('#roster-player');
    expect(row?.textContent).toMatch(/Curomo/);
    expect(row?.textContent).not.toMatch(/Suggested/);
  });

  it('shows Player 1 / Player 2 wording for local two-player and You / Computer otherwise', () => {
    const solo = setup();
    expect(solo.view.node.textContent).toMatch(/Computer/);
    document.body.replaceChildren();
    const local = setup({ mode: 'local' });
    local.view.refresh();
    expect(local.view.node.textContent).toMatch(/Player 2/);
    expect(local.view.node.textContent).not.toMatch(/Computer/);
  });

  it('never shows the retired mode words to players', () => {
    const { view, tiles } = setup();
    tiles()[0]?.click();
    expect(view.node.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
