// @vitest-environment happy-dom
import { CHARACTER_TEXT, getCharacter, type CharacterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { heroLife, raceLabel, rosterView, shortName } from './roster-view';

const ID = [...CHARACTER_TEXT.keys()][0] as CharacterId;

describe('roster-view helpers', () => {
  it('shortName returns the visible name and falls back to the raw id', () => {
    expect(shortName(ID)).toBe(CHARACTER_TEXT.get(ID)?.name);
    expect(shortName('no-such-hero')).toBe('no-such-hero');
  });

  it('raceLabel appends the element word in parentheses', () => {
    expect(raceLabel(ID)).toBe(`${shortName(ID)} (${getCharacter(ID).element})`);
  });

  it('heroLife is a positive integer and stable across cached calls', () => {
    const a = heroLife(ID, 1);
    expect(Number.isInteger(a)).toBe(true);
    expect(a).toBeGreaterThan(0);
    expect(heroLife(ID, 1)).toBe(a);
  });

  it('heroLife clamps team size to 1..3', () => {
    expect(heroLife(ID, 0)).toBe(heroLife(ID, 1));
    expect(heroLife(ID, 9)).toBe(heroLife(ID, 3));
  });
});

const opt = (v: string): HTMLOptionElement => {
  const o = document.createElement('option');
  o.value = v;
  o.textContent = v;
  return o;
};

describe('roster-view picker buttons carry data-element', () => {
  it('every hero tile and every filled stack row has the data-element of its hero', () => {
    const races = ['sindarosa', 'lavax', 'rokcore'] as CharacterId[];
    const mk = (): HTMLSelectElement => {
      const s = document.createElement('select');
      for (const r of races) s.append(opt(r));
      return s;
    };
    const mode = document.createElement('select');
    mode.append(opt('ai'));
    const fields = { mode, player: mk(), enemy: mk() };
    fields.player.value = 'sindarosa';
    fields.enemy.value = 'rokcore';
    const v = rosterView({ races, fields: () => fields, sides: [['player'], ['enemy']], changed: () => undefined, fight: () => undefined });
    document.body.append(v.node);
    v.refresh();
    const tiles = [...v.node.querySelectorAll<HTMLButtonElement>('.heroTile')];
    expect(tiles).toHaveLength(races.length);
    for (const t of tiles) expect(t.getAttribute('data-element')).toBe(getCharacter(t.dataset['hero'] as CharacterId).element);
    const rows = [...v.node.querySelectorAll<HTMLButtonElement>('.rosterSlot')];
    expect(rows.length).toBeGreaterThan(0);
    const player = v.node.querySelector('#roster-player');
    const enemy = v.node.querySelector('#roster-enemy');
    expect(player?.getAttribute('data-element')).toBe(getCharacter('sindarosa' as CharacterId).element);
    expect(enemy?.getAttribute('data-element')).toBe(getCharacter('rokcore' as CharacterId).element);
    document.body.replaceChildren();
  });
});
