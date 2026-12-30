// @vitest-environment happy-dom
// Taking a hero back off the team greys out Fight / Start. A keyboard player standing on it must not be dropped on the page
// (browsers blur a disabled button; happy-dom does not, so "kept" means focus is on an enabled control).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arcadePickView } from './arcade-versus';
import { key, LEVELS, RACES } from './arcade-versus-kit';
import { tourPickView } from './tour';

afterEach(() => { document.body.replaceChildren(); });

const press = (code: string): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
};

function takeBack(selector: string, random: string, cancel: () => void): void {
  const fight = document.querySelector<HTMLButtonElement>(selector) as HTMLButtonElement;
  expect(fight.disabled).toBe(false);
  fight.focus();
  cancel();
  expect(fight.disabled).toBe(true);
  expect(document.activeElement).toBe(document.querySelector(random));
}

describe('Fight greyed out under the keyboard', () => {
  it('World Tour: Q on Start tour hands the keys to Random', () => {
    document.body.append(tourPickView({ races: RACES, current: ['sindarosa', 'rokcore', 'lavax'], mine: ['hero1', 'hero2', 'hero3'], onStart: vi.fn() }));
    takeBack('#tourStart', '#tourRandom', () => { press('KeyQ'); });
  });

  it('Versus, two players: Player 2 taking a hero back moves Player 1 off Fight', () => {
    const team = ['sindarosa', 'rokcore', 'lavax'] as const;
    const [player, partner, partner2] = team;
    const current = { player, partner, partner2, enemy: player, enemyPartner: partner, enemyPartner2: partner2, level: '2', size: '3', mode: 'local' };
    const mine = ['player', 'partner', 'partner2', 'enemy', 'enemyPartner', 'enemyPartner2'];
    document.body.append(arcadePickView({ races: RACES, levels: LEVELS, current, mine, onStart: vi.fn() }));
    takeBack('.vsFight', '.vsRandom', () => { key('KeyO'); });
  });
});
