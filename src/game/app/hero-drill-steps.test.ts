import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, characterId, getCharacter, SNAG_ABILITY } from '@core/index';
import { SNAG_LESSON } from '@ui/screens/ability-lessons';
import { ARCADE_RACES } from './arcade-pick';
import { advanceDrill, drillHash, drillHeroFromHash, heroDrillScene, heroDrillSteps } from './hero-drill-steps';
import { initialProgress, type TutorialEvent } from './tutorial-steps';

const BANNED = /classic|arcade|ruleset|capture/i;
const hit = (ability: number): TutorialEvent => ({ kind: 'hit', ability });
const SUPER: TutorialEvent = { kind: 'super' };
/** Fake def indices: the slug is the ability id of the hero under test, 99 is the Snag rope hit. */
const slugs =
  (ids: readonly string[]) =>
  (i: number): string =>
    i === 99 ? SNAG_ABILITY : (ids[i] ?? '');

describe('hero drill steps', () => {
  it('has a drill for every released hero, ending on Super, in player words', () => {
    expect(ARCADE_RACES.length).toBeGreaterThan(0);
    for (const hero of ARCADE_RACES) {
      const steps = heroDrillSteps(hero);
      expect(steps.length, hero).toBeGreaterThan(1);
      expect(steps.at(-1)?.id, hero).toBe('super');
      for (const s of steps) {
        expect(s.title.length, hero).toBeGreaterThan(0);
        expect(s.prompt.length, hero).toBeGreaterThan(0);
        expect(`${s.title} ${s.prompt}`, hero).not.toMatch(BANNED);
      }
      const scene = heroDrillScene(hero);
      expect(ARCADE_RACES.map(String).includes(scene.hero), hero).toBe(true);
      expect(ARCADE_RACES.map(String).includes(scene.foe), scene.foe).toBe(true);
      expect(scene.stage, hero).toBe(getCharacter(hero).element);
      expect(
        steps.every((s) => s.scene === scene.stage),
        hero,
      ).toBe(true);
    }
  });

  it('gives the Snag box the Snag lesson text', () => {
    for (const [id, slot] of Object.entries(ARCADE_SNAG_SLOT)) {
      const steps = heroDrillSteps(characterId(id));
      const step = steps.find((s) => s.id === (slot === 0 ? 'attack' : 'ability'));
      expect(step?.prompt, id).toContain(SNAG_LESSON.line);
      expect(step?.title, id).toContain('Snag');
    }
  });

  it('advances on the box ability, ignores other hits, and Super only on its step', () => {
    const hero = characterId('fiara');
    const slugAt = slugs(getCharacter(hero).abilities);
    const steps = heroDrillSteps(hero);
    expect(steps).toHaveLength(3);
    let p = initialProgress();
    p = advanceDrill(p, hero, steps, SUPER, slugAt);
    expect(p.index).toBe(0);
    p = advanceDrill(p, hero, steps, hit(1), slugAt);
    expect(p.index).toBe(0);
    p = advanceDrill(p, hero, steps, hit(0), slugAt);
    expect(p.index).toBe(1);
    p = advanceDrill(p, hero, steps, hit(0), slugAt);
    expect(p.index).toBe(1);
    p = advanceDrill(p, hero, steps, hit(1), slugAt);
    expect(p.index).toBe(2);
    p = advanceDrill(p, hero, steps, hit(0), slugAt);
    expect(p.index).toBe(2);
    p = advanceDrill(p, hero, steps, SUPER, slugAt);
    expect(p.index).toBe(steps.length);
    expect(advanceDrill(p, hero, steps, SUPER, slugAt)).toBe(p);
  });

  it('completes a Snag box on a rope hit', () => {
    const hero = characterId('wispera');
    const steps = heroDrillSteps(hero);
    const slugAt = slugs(getCharacter(hero).abilities);
    expect(advanceDrill(initialProgress(), hero, steps, hit(1), slugAt).index).toBe(0);
    expect(advanceDrill(initialProgress(), hero, steps, hit(99), slugAt).index).toBe(1);
  });
});

describe('drill route hash', () => {
  it('reads a released hero slug and ignores everything else', () => {
    const hero = ARCADE_RACES[0] as string;
    expect(drillHeroFromHash(`#tutorial?hero=${hero}`)).toBe(hero);
    expect(drillHeroFromHash(drillHash(ARCADE_RACES[0] as never))).toBe(hero);
    expect(drillHeroFromHash('#tutorial')).toBeUndefined();
    expect(drillHeroFromHash('#tutorial?hero=nobody')).toBeUndefined();
    expect(drillHeroFromHash('#tutorial?hero=__proto__')).toBeUndefined();
  });
});
