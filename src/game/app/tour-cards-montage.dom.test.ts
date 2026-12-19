import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { overCard, victoryCard } from './tour-cards';
import { startRun } from './tour-model';

vi.mock('../platform/splash-art', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../platform/splash-art')>()),
  applyBackdrop: () => Promise.resolve(),
}));
vi.mock('@ui/screens/select-backdrop', () => ({ resultBackdrop: (): void => undefined }));

describe('tour ending montage (?ff=vsMontage)', () => {
  const r = startRun(ARCADE_RACES.slice(0, 3), 7);
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); window.history.replaceState(null, '', '/'); });

  it('stays off by default', () => {
    const v = victoryCard(r, () => undefined);
    vi.runAllTimers();
    expect(v.querySelector('h1.heading')?.hasAttribute('data-montage-step')).toBe(false);
  });

  it('plays on the victory and game over headings with the flag', () => {
    window.history.replaceState(null, '', '/?ff=vsMontage');
    for (const v of [victoryCard(r, () => undefined), overCard(r, 'stage 3', () => undefined)]) {
      vi.runAllTimers();
      expect(v.querySelector('h1.heading')?.hasAttribute('data-montage-step')).toBe(true);
    }
  });
});
