// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { rosterView } from './roster-view';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'lavax', 'rokcore', 'curomo'] as CharacterId[];

function select(values: readonly string[], value: string): HTMLSelectElement {
  const s = document.createElement('select');
  for (const v of ['', ...values]) {
    const o = document.createElement('option');
    o.value = v;
    s.append(o);
  }
  s.value = value;
  return s;
}

/** Against the computer: Player 1 has picked, then clicked the computer's row ("Next pick goes to the computer"). */
function aimedAtComputer() {
  const fields = { mode: select(['ai', 'local'], 'ai'), player: select(RACES, 'sindarosa'), enemy: select(RACES, 'rokcore') };
  const fight = vi.fn();
  const view = rosterView({ races: RACES, fields: () => fields, sides: [['player'], ['enemy']], changed: () => undefined, fight, rng: () => 0.99 });
  document.body.append(view.node);
  view.refresh();
  view.node.querySelector<HTMLButtonElement>('.heroTile[data-hero="lavax"]')?.click();
  const row = view.node.querySelector<HTMLElement>('#roster-enemy') as HTMLElement;
  row.click();
  const press = (code: string): void => {
    row.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  };
  return { fields, fight, press, live: () => view.node.querySelector('[role=status]')?.textContent ?? '' };
}

describe('picking the computer hero with the pick keys', () => {
  it('Space gives the hero under the cursor to the aimed computer, not a fight', () => {
    const { fields, fight, press, live } = aimedAtComputer();
    press('Space'); // the cursor is still on Lavax
    expect(fight).not.toHaveBeenCalled();
    expect(fields.player.value).toBe('lavax');
    expect(fields.enemy.value).toBe('lavax');
    expect(live()).toMatch(/^The computer picked .+ Aim is back on you\.$/);
  });

  it('E picks a random hero for the aimed computer, and Q then works on your team again', () => {
    const { fields, press, live } = aimedAtComputer();
    press('KeyE');
    expect(live()).toMatch(/^The computer picked /);
    expect(fields.player.value).toBe('lavax');
    press('KeyQ');
    expect(fields.player.value).toBe('');
  });
});
