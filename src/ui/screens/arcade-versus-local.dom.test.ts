// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PickValues } from './arcade-versus';
import { change, mount, sel } from './arcade-versus-kit';

// The local two-player picker by team size (tests/e2e/arcade-local.spec.ts checked this in a browser; e2e-trophy-move-arcade-local-1223).
// The mode switch itself (labels, AI level, key sheet, no Online link, 3v3 default) is in arcade-versus-form.dom.test.ts.

afterEach(() => {
  document.body.replaceChildren();
});

const heroes = ['arcadePlayer', 'arcadePartner', 'arcadePartner2', 'arcadeEnemy', 'arcadeEnemyPartner', 'arcadeEnemyPartner2'];
const disabled = (): string[] => heroes.filter((id) => sel(id).disabled);
const labelOf = (id: string): string => document.querySelector(`label[for="${id}"]`)?.textContent ?? '';

describe('Two players on one screen: hero selects by team size', () => {
  it('the default is 3v3 with all six hero selects enabled, labelled Player 1/2 hero 1..3', () => {
    mount();
    change(sel('arcadeMode'), 'local');
    expect(sel('arcadeSize').value).toBe('3');
    expect(disabled()).toEqual([]);
    expect(heroes.map(labelOf)).toEqual(['Player 1 hero 1', 'Player 1 hero 2', 'Player 1 hero 3', 'Player 2 hero 1', 'Player 2 hero 2', 'Player 2 hero 3']);
  });

  it('2v2 disables hero 3 for both players, and 1v1 also hero 2 (the Team select keeps the 1v1 option)', () => {
    mount();
    change(sel('arcadeMode'), 'local');
    expect([...sel('arcadeSize').options].map((o) => o.value)).toEqual(['1', '2', '3']);
    change(sel('arcadeSize'), '2');
    expect(disabled()).toEqual(['arcadePartner2', 'arcadeEnemyPartner2']);
    change(sel('arcadeSize'), '1');
    expect(disabled()).toEqual(['arcadePartner', 'arcadePartner2', 'arcadeEnemyPartner', 'arcadeEnemyPartner2']);
    change(sel('arcadeSize'), '3');
    expect(disabled()).toEqual([]);
  });

  it('Fight! submits both benches and the local mode with the picked heroes', () => {
    const onStart = vi.fn();
    const page = mount(onStart);
    change(sel('arcadeMode'), 'local');
    change(sel('arcadePlayer'), 'sindarosa');
    change(sel('arcadePartner'), 'rokcore');
    change(sel('arcadePartner2'), 'lavax');
    change(sel('arcadeEnemy'), 'lavax');
    change(sel('arcadeEnemyPartner'), 'sindarosa');
    change(sel('arcadeEnemyPartner2'), 'rokcore');
    page.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(onStart.mock.calls[0]?.[0] as PickValues).toMatchObject({
      mode: 'local', size: '3', player: 'sindarosa', partner: 'rokcore', partner2: 'lavax', enemy: 'lavax', enemyPartner: 'sindarosa', enemyPartner2: 'rokcore',
    });
  });
});
