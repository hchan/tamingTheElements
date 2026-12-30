import { afterEach, describe, expect, it } from 'vitest';
import { key, mount } from './arcade-versus-kit';

const line = (): HTMLElement => document.getElementById('arcadeFightHint') as HTMLElement;
const shown = (): string => (line().hidden ? '' : line().textContent);
const tiles = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.heroTile')];
const FULL = 'Team full: press Fight!, or remove a hero first';

describe('Versus picker: a press that cannot pick says why on screen', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('a second hero on a full team, by click or Random, shows the reason until the team changes', () => {
    mount();
    tiles()[1]?.click();
    expect(shown()).toBe('');
    tiles()[2]?.click();
    expect(shown()).toBe(FULL);
    document.getElementById('roster-player')?.click();
    expect(shown()).not.toBe(FULL);

    tiles()[1]?.click();
    document.getElementById('arcadeRandom')?.click();
    expect(shown()).toBe(FULL);
    key('KeyQ');
    expect(shown()).not.toBe(FULL);
  });

  it('a hero already on the team is named', () => {
    mount(undefined, { size: '2' });
    tiles()[1]?.click();
    tiles()[1]?.click();
    expect(shown()).toMatch(/is already on your team$/);
  });
});
