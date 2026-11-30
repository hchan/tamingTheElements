import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { buildTour } from './tour-model';
import { tourTitleCard } from './tour-title-card';

const HERO = ['fiara', 'rokcore', 'curomo'] as CharacterId[];

describe('tourTitleCard', () => {
  const t = buildTour(HERO, 3);
  const at = (i: number): (typeof t)[number] => t[i] as (typeof t)[number];

  it('gives the Void stage a boss card', () => {
    const c = tourTitleCard(at(8));
    expect(c).toMatchObject({ boss: true, kicker: 'Final stage', title: 'The Eternal Void' });
  });

  it('gives the first stage a plain card counting fights to the Void', () => {
    const c = tourTitleCard(at(0));
    expect(c.boss).toBe(false);
    expect(c.kicker).toBe('Stage 1 of 9');
    expect(c.subtitle).toBe('8 fights until the Void.');
  });

  it('singles out the stage before the boss and never shows banned words', () => {
    expect(tourTitleCard(at(7)).subtitle).toBe('One fight left before the Void.');
    for (const s of t) {
      expect(JSON.stringify(tourTitleCard(s))).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
