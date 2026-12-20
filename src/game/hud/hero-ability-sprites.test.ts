import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../core/data/abilities-all';
import { aiIconKeyOfSprite } from './ability-icon-art';

// Moved from tests/e2e/ability-icons-shot.spec.ts: the race -> bar sprite -> approved AI icon mapping is data, not browser.
const HERO_ABILITY: Record<string, [string, string]> = {
  kindrel: ['ember-bite', 'emberBite'],
  quarrak: ['hurl-rock', 'hurlRock'],
  glimmaw: ['lure-orb', 'lureOrb'],
  vortigal: ['talon-rake', 'talonRake'],
};

describe('hero ability bar sprites wear an approved AI icon', () => {
  for (const [race, [slug, sprite]] of Object.entries(HERO_ABILITY)) {
    it(`${race}: ${slug} has sprite ${sprite} and an icon key`, () => {
      const def = ALL_ABILITIES.find((a) => (a as { slug?: string }).slug === slug || String(a.id) === slug);
      expect(def?.sprite).toBe(sprite);
      expect(aiIconKeyOfSprite(sprite)).toBeDefined();
    });
  }
});
