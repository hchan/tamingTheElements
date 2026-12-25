import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { advance, buildTour, startRun, useContinue } from './tour-model';
import { tourTitleCard } from './tour-title-card';

const HERO = ['fiara', 'rokcore', 'curomo'] as CharacterId[];

describe('tourTitleCard', () => {
  const t = buildTour(HERO, 3);
  const at = (i: number): (typeof t)[number] => t[i] as (typeof t)[number];

  it('gives the Void stage a boss card', () => {
    const c = tourTitleCard(at(8), 3);
    expect(c).toMatchObject({ boss: true, kicker: 'Final stage', title: 'The Eternal Void' });
  });

  // The boss fight can be retried like any other, so "no second chance" is true only once the continues are spent.
  it.each([3, 1, 0])('the boss card says "no second chance" only when a loss ends the run (%i continues)', (continues) => {
    const lost = advance({ ...startRun([HERO[0] as CharacterId, HERO[1] as CharacterId, HERO[2] as CharacterId], 3), stage: 8, continues }, false);
    const retried = useContinue(lost).status === 'playing';
    expect(retried).toBe(continues > 0);
    expect(tourTitleCard(at(8), continues).subtitle.includes('no second chance')).toBe(!retried);
  });

  it('gives the first stage a plain card counting fights to the Void', () => {
    const c = tourTitleCard(at(0), 3);
    expect(c.boss).toBe(false);
    expect(c.kicker).toBe('Stage 1 of 9');
    expect(c.subtitle).toBe('8 fights until the Void.');
  });

  it('singles out the stage before the boss and never shows banned words', () => {
    expect(tourTitleCard(at(7), 3).subtitle).toBe('One fight left before the Void.');
    for (const s of t) {
      expect(JSON.stringify(tourTitleCard(s, 0))).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
