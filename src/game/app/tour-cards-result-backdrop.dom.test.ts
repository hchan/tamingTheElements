import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCharacter, type CharacterId } from '@core/index';
import { ARCADE_RACES } from './arcade-pick';

const h = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../platform/splash-art', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../platform/splash-art')>()),
  applyBackdrop: (node: { dataset: Record<string, string> }, slot: string, element: string) => {
    h.calls.push([slot, element]);
    node.dataset['splash'] = slot;
    return Promise.resolve();
  },
}));

import { overCard, victoryCard } from './tour-cards';
import { startRun } from './tour-model';

describe('tour ending backdrops', () => {
  beforeEach(() => { h.calls.length = 0; });
  const r = startRun(ARCADE_RACES.slice(0, 3), 7);
  const lead = getCharacter(r.hero[0] as CharacterId).element;

  it('victory asks for the win art of the lead hero element', () => {
    const v = victoryCard(r, () => undefined);
    expect(h.calls).toEqual([['win', lead]]);
    expect(v.dataset['splash']).toBe('win');
  });

  it('game over asks for the lose art of the lead hero element', () => {
    const v = overCard(r, 'stage 3', () => undefined);
    expect(h.calls).toEqual([['lose', lead]]);
    expect(v.dataset['splash']).toBe('lose');
  });
});
