import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, characterId, getCharacter, SNAG_ABILITY } from '@core/index';
import { ABILITY_LESSONS, SNAG_LESSON } from '@ui/screens/ability-lessons';
import { heroProfile } from '@ui/screens/hero-info';
import { ARCADE_RACES } from './arcade-pick';
import { advanceDrill, drillHash, drillHeroFromHash, heroDrillScene, heroDrillSteps } from './hero-drill-steps';
import { initialProgress, type TutorialEvent } from './tutorial-steps';
import { DEFAULT_BINDINGS, rebind } from '../platform/input/bindings';
import { commandFromHeld, snagCommand } from '../input/key-map';
import { FORBIDDEN_WORDS_SUBSTRING_RE as BANNED } from '@ui/forbidden-words-testkit';

const titleCase = (id: string): string =>
  id
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
const hit = (ability: number): TutorialEvent => ({ kind: 'hit', ability });
const SUPER: TutorialEvent = { kind: 'super' };
/** Fake def indices: the slug is the ability id of the hero under test, 99 is the Snag rope hit. */
const slugs =
  (ids: readonly string[]) =>
  (i: number): string =>
    i === 99 ? SNAG_ABILITY : (ids[i] ?? '');

describe('the drill card of a Snag box whose own key was taken', () => {
  const heroes = ARCADE_RACES.filter((h) => ARCADE_SNAG_SLOT[h] !== undefined);

  it('names the Snag key, which still throws the rope', () => {
    expect(heroes.length).toBeGreaterThan(0);
    for (const hero of heroes) {
      const box = ARCADE_SNAG_SLOT[hero] ?? 0;
      const b = { ...DEFAULT_BINDINGS, [box === 0 ? 'slot1' : 'slot2']: [] };
      expect(commandFromHeld(b, new Set(['KeyC']), false, true, snagCommand(box)), hero).toBe(snagCommand(box));
      expect(heroDrillSteps(hero, b)[box]?.prompt, hero).toMatch(/: press C\.$/);
    }
  });

  it('says unbound when neither key is left', () => {
    for (const hero of heroes) {
      const b = { ...DEFAULT_BINDINGS, slot1: [], slot2: [], capture: [] };
      expect(heroDrillSteps(hero, b)[ARCADE_SNAG_SLOT[hero] ?? 0]?.prompt, hero).toMatch(/: press unbound\.$/);
    }
  });
});

describe('hero drill steps', () => {
  it('has a drill for every released hero, ending on Super, in player words', () => {
    expect(ARCADE_RACES).toContain('fiara');
    for (const hero of ARCADE_RACES) {
      const steps = heroDrillSteps(hero);
      expect(steps, hero).toHaveLength(3);
      expect(steps.at(-1)?.id, hero).toBe('super');
      for (const s of steps) {
        expect(s.title, hero).toMatch(/^\S.*\S$/);
        expect(s.prompt, hero).toMatch(/^\S.*\S$/);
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

  it('references only abilities in the hero kit', () => {
    for (const hero of ARCADE_RACES) {
      const kit = getCharacter(hero).abilities;
      const snagSlot = ARCADE_SNAG_SLOT[hero];
      const boxSteps = heroDrillSteps(hero).filter((s) => s.id !== 'super');
      expect(boxSteps.map((s) => s.id), hero).toEqual(['attack', 'ability']);
      const allowed = new Set<string>();
      boxSteps.forEach((s, i) => {
        const box = s.id === 'attack' ? 0 : 1;
        expect(s.target, hero).toEqual({ kind: 'ability', which: box === 0 ? 'primary' : 'secondary' });
        const abilityId = snagSlot === box ? 'snag' : kit[box];
        if (snagSlot === box) expect(abilityId, hero).toBe('snag');
        else expect(kit, `${hero} box ${String(box)} in kit`).toContain(abilityId);
        const lesson = snagSlot === box ? SNAG_LESSON : ABILITY_LESSONS.get(abilityId ?? '');
        expect(lesson, `${hero} ${String(abilityId)} lesson`).toMatchObject({ abilityId });
        expect(lesson?.abilityId, hero).toBe(abilityId);
        const finish = `To finish this step, ${s.use ? 'use it once' : 'land one hit with it'}: press ${String(box + 1)}.`;
        expect(s.prompt, hero).toBe(`${lesson?.line ?? ''} Try: ${lesson?.tip ?? ''} ${finish}`);
        // The same name the hero panel shows ("Circus of Slime", not the slug in capitals).
        expect(s.title, hero).toBe(`Drill ${String(i + 1)}: ${heroProfile(hero).abilities[box]?.name ?? ''}`);
        allowed.add(abilityId ?? '');
      });
      // No step may carry the lesson text or title of an ability outside the kit.
      for (const [id, lesson] of ABILITY_LESSONS) {
        if (allowed.has(id) || id === 'snag') continue;
        for (const s of boxSteps) {
          expect(s.prompt, `${hero} step mentions ${id}`).not.toContain(lesson.line);
          expect(s.title, `${hero} step mentions ${id}`).not.toContain(titleCase(id));
        }
      }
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
    const hero = ARCADE_RACES.find((h) => ARCADE_SNAG_SLOT[h] === undefined && heroDrillSteps(h).every((s) => !s.use)) ?? characterId('fiara');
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

  it('curomo: one Snag hit completes only the Snag step, Super stays pending', () => {
    const hero = characterId('curomo');
    const steps = heroDrillSteps(hero);
    const slugAt = slugs(getCharacter(hero).abilities);
    let p = advanceDrill(initialProgress(), hero, steps, hit(0), slugAt);
    expect(steps[p.index]?.title).toContain('Drill 2: Snag');
    p = advanceDrill(p, hero, steps, hit(99), slugAt);
    expect(steps[p.index]?.title).toMatch(/^Drill 3: Super/);
    expect(steps[p.index]?.title).not.toContain('Drill 4');
  });

  it('completes a heal or boost box when it is cast, not on a hit, and names the rebound key', () => {
    const hero = characterId('fiara');
    const steps = heroDrillSteps(hero, rebind(DEFAULT_BINDINGS, 'slot1', ['KeyJ']));
    expect(steps[0]).toMatchObject({ use: true });
    expect(steps[0]?.prompt).toContain('use it once: press J.');
    expect(steps[0]?.prompt).not.toContain('land one hit');
    expect(steps[1]?.use).toBeUndefined();
    const slugAt = slugs(getCharacter(hero).abilities);
    expect(advanceDrill(initialProgress(), hero, steps, hit(0), slugAt).index).toBe(0);
    const p = advanceDrill(initialProgress(), hero, steps, { kind: 'used' }, slugAt);
    expect(p.index).toBe(1);
    expect(advanceDrill(p, hero, steps, { kind: 'used' }, slugAt).index).toBe(1);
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
