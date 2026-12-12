import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';

const h = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../platform/splash-art', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../platform/splash-art')>()),
  applyBackdrop: (node: { dataset: Record<string, string> }, slot: string, element: string) => {
    h.calls.push([slot, element]);
    if (element !== 'void') node.dataset['splash'] = slot;
    return Promise.resolve();
  },
}));

import { splashView } from './tour-cards';
import { buildTour, startRun, type TourStage } from './tour-model';

describe('tour splash backdrop', () => {
  beforeEach(() => { h.calls.length = 0; });
  const r = startRun(ARCADE_RACES.slice(0, 3), 7);
  const stage = buildTour(r.hero, r.seed)[0] as TourStage;

  it('a fire stage asks for the vs backdrop of its element', () => {
    const view = splashView(r, { ...stage, location: 'fire' });
    expect(h.calls).toEqual([['vs', 'fire']]);
    expect(view.id).toBe('tourSplash');
    expect(view.dataset['splash']).toBe('vs');
  });

  it('a void stage leaves the plain screen', () => {
    const view = splashView(r, { ...stage, location: 'void' });
    expect(view.dataset['splash']).toBeUndefined();
  });
});
