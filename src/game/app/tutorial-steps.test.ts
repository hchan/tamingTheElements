import { describe, expect, it } from 'vitest';
import { characterId, getCharacter, heroStyleOf, MAGIC_ORB, MAGIC_SPELLS, MagicSpell } from '@core/index';
import { ARCADE_RACES } from './arcade-pick';
import { DEFAULT_BINDINGS, rebind } from '../platform/input/bindings';
import { HAZARD_WORDS } from '../fx/hazard-look';
import { AIR_DIVERT_VIEW_ENABLED, FIRE_BURN_LINE, FIRE_BURN_VIEW_ENABLED, patchAirPrompt, patchFirePrompt, advance, currentStep, ELEMENT_HITS, ELEMENT_LINE, initialProgress, isFinished, TUTORIAL_FOE, TUTORIAL_HERO, TUTORIAL_SCENES, TUTORIAL_STEPS, SUPER_HIT_ABILITY, TRAP_HIT_ABILITY, tutorialSteps, type TutorialEvent } from './tutorial-steps';

const hit = (ability: number): TutorialEvent => ({ kind: 'hit', ability });
const SUPER: TutorialEvent = { kind: 'super' };

describe('tutorial steps', () => {
  it('has the lessons in order, each with words and no banned player-facing terms', () => {
    expect(TUTORIAL_STEPS.map((s) => s.id)).toEqual(['attack', 'ability', 'super', 'element', 'weather', 'cleanse', 'guard', 'patchFire', 'patchWater', 'patchAir', 'patchEarth']);
    for (const s of TUTORIAL_STEPS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(`${s.title} ${s.prompt}`).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });

  it('points the slot lessons at a slot and leaves the arena lessons alone', () => {
    expect(TUTORIAL_STEPS.map((s) => s.target?.kind ?? null)).toEqual(['ability', 'trap', 'super', null, 'weather', 'cleanse', 'guard', null, null, null, null]);
  });

  it('fights each patch lesson with a hero of the stage element (the rock lesson with a non-earth hero)', () => {
    for (const s of TUTORIAL_STEPS) {
      const scene = TUTORIAL_SCENES[s.scene];
      expect(ARCADE_RACES).toContain(characterId(scene.hero));
      expect(ARCADE_RACES).toContain(characterId(scene.foe));
      if (s.id === 'patchFire' || s.id === 'patchWater' || s.id === 'patchAir') expect(getCharacter(characterId(scene.hero)).element).toBe(scene.stage);
      if (s.id === 'patchEarth') expect(getCharacter(characterId(scene.hero)).element).not.toBe('earth');
    }
  });

  it('walks weather, cleanse, guard and the patches', () => {
    let p = { ...initialProgress(), index: 4 };
    for (const [id, e] of [['weather', 'weather'], ['cleanse', 'cleanse'], ['guard', 'guard']] as const) {
      expect(currentStep(p)?.id).toBe(id);
      p = advance(advance(p, SUPER), { kind: e });
    }
    // Fire patch: a hit counts only while standing on a patch.
    expect(currentStep(p)?.id).toBe('patchFire');
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('patchFire');
    p = advance(advance(p, { kind: 'patch' }), { kind: 'patchLeft' });
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('patchFire');
    p = advance(advance(p, { kind: 'patch' }), hit(3));
    expect(currentStep(p)?.id).toBe('patchWater');
    // Water and air patches: the stage changes on its own, so a patch counts only once the player has walked in this lesson.
    p = advance(p, { kind: 'patch' });
    expect(currentStep(p)?.id).toBe('patchWater');
    p = advance(p, { kind: 'walk' });
    expect(currentStep(p)?.id).toBe('patchAir');
    p = advance(advance(p, { kind: 'blocked' }), { kind: 'patch' });
    expect(currentStep(p)?.id).toBe('patchAir');
    p = advance(advance(advance(p, { kind: 'patchLeft' }), { kind: 'walk' }), { kind: 'patch' });
    expect(currentStep(p)?.id).toBe('patchEarth');
    p = advance(p, { kind: 'blocked' });
    expect(isFinished(p)).toBe(true);
  });

  it('keeps standing on a patch from the guard lesson into the fire-patch lesson, and clears it on a scene change', () => {
    let p = { ...initialProgress(), index: TUTORIAL_STEPS.findIndex((s) => s.id === 'guard') };
    p = advance(advance(p, { kind: 'patch' }), { kind: 'guard' });
    expect(currentStep(p)?.id).toBe('patchFire');
    expect(p.onPatch).toBe(true);
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('patchWater');
    expect(p.onPatch).toBe(false);
  });

  it('completes the air-patch lesson on a diverted shot', () => {
    const at = { ...initialProgress(), index: TUTORIAL_STEPS.findIndex((s) => s.id === 'patchAir') };
    expect(currentStep(advance(at, { kind: 'blocked' }))?.id).toBe('patchAir');
    expect(currentStep(advance(at, { kind: 'diverted' }))?.id).toBe('patchEarth');
    const water = { ...initialProgress(), index: TUTORIAL_STEPS.findIndex((s) => s.id === 'patchWater') };
    expect(currentStep(advance(water, { kind: 'diverted' }))?.id).toBe('patchWater');
  });

  it('adds the divert sentence to the air lesson now the view flag is on', () => {
    expect(AIR_DIVERT_VIEW_ENABLED).toBe(true);
    const air = TUTORIAL_STEPS.find((s) => s.id === 'patchAir');
    // Rule: tests/repo/gem-words-match-rules.test.ts plays it (an air hero's own shots never bend).
    expect(air?.prompt).toContain('Shots by heroes of other elements bend down in it.');
    expect(patchAirPrompt(true)).toBe(air?.prompt);
    expect(patchAirPrompt(false)).not.toMatch(/bend/i);
    expect(patchAirPrompt(true)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('adds the burn sentence to the fire lesson only when the flag is on', () => {
    // Pinned by literal: mirrors TERRAIN_FIRE_BURN_ENABLED (true since SIM_VERSION 164); tests/repo/help-arena-words.test.ts checks the core flag.
    expect(FIRE_BURN_VIEW_ENABLED).toBe(true);
    expect(FIRE_BURN_LINE).toBe('A hero of another element standing on a fire patch is burned.');
    const fire = TUTORIAL_STEPS.find((s) => s.id === 'patchFire');
    expect(fire?.prompt).toContain(FIRE_BURN_LINE);
    expect(patchFirePrompt(true)).toBe(fire?.prompt);
    expect(patchFirePrompt(false)).not.toMatch(/burned/i);
    expect(patchFirePrompt(true)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('teaches the real element table, and the hero beats the foe', () => {
    expect(ELEMENT_LINE).toMatch(/fire beats air.*air beats earth.*earth beats water.*water beats fire/i);
    expect(getCharacter(characterId(TUTORIAL_HERO)).element).toBe('fire');
    expect(getCharacter(characterId(TUTORIAL_FOE)).element).toBe('air');
    expect(ARCADE_RACES).toContain(characterId(TUTORIAL_HERO));
    expect(ARCADE_RACES).toContain(characterId(TUTORIAL_FOE));
  });

  it('walks the lessons: a hit, the trap burst, a super, then the element hits', () => {
    let p = initialProgress();
    p = advance(p, SUPER);
    expect(currentStep(p)?.id).toBe('attack');
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('ability');
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('ability');
    p = advance(p, hit(4));
    expect(currentStep(p)?.id).toBe('ability');
    p = advance(p, hit(TRAP_HIT_ABILITY));
    expect(currentStep(p)?.id).toBe('super');
    p = advance(p, hit(4));
    expect(currentStep(p)?.id).toBe('super');
    p = advance(p, SUPER);
    expect(currentStep(p)?.id).toBe('element');
    for (let i = 1; i < ELEMENT_HITS; i++) {
      p = advance(p, hit(3));
      expect(isFinished(p)).toBe(false);
    }
    p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('weather');
    expect(advance(p, hit(3))).toBe(p);
  });
});

describe('Lesson 4 hits', () => {
  it('does not count the Super of lesson 3 still landing', () => {
    let p = { ...initialProgress(), index: TUTORIAL_STEPS.findIndex((s) => s.id === 'element') };
    for (let i = 0; i < ELEMENT_HITS + 1; i++) p = advance(p, hit(SUPER_HIT_ABILITY));
    expect(currentStep(p)?.id).toBe('element');
    for (let i = 0; i < ELEMENT_HITS; i++) p = advance(p, hit(3));
    expect(currentStep(p)?.id).toBe('weather');
  });
});

describe('Lesson 2 prompt keys', () => {
  const lesson2 = (s: readonly { id: string; prompt: string }[]): string => s.find((x) => x.id === 'ability')?.prompt ?? '';
  it('names the trap and its key: the lesson hero is ranged and her other ability box is a heal', () => {
    expect(heroStyleOf(characterId(TUTORIAL_SCENES.fire.hero))).toBe('ranged');
    const p = lesson2(TUTORIAL_STEPS);
    expect(p).toBe('Now press the highlighted slot, Ember Flutter on 3. It costs a little health, flies at the foe and bursts. If it fades before it arrives, move closer and try again.');
  });
  it('shows the rebound keys', () => {
    const p = lesson2(tutorialSteps(rebind(DEFAULT_BINDINGS, 'trap', ['KeyJ'])));
    expect(p).toContain('Ember Flutter on J.');
  });
  it('says how to cast when Trap has no key, instead of naming a key called unbound', () => {
    const p = lesson2(tutorialSteps(rebind(DEFAULT_BINDINGS, 'trap', [])));
    expect(p).not.toContain('unbound');
    expect(p).toContain('Ember Flutter. No key is set for Trap: click the slot, or set a key in Settings.');
  });
});

describe('lessons on what the arena does', () => {
  const lesson = (id: string): (typeof TUTORIAL_STEPS)[number] | undefined => TUTORIAL_STEPS.find((s) => s.id === id);

  it('lesson 1 names the hazard of its own stage with the word on the warning chip', () => {
    expect(TUTORIAL_SCENES.fire.stage).toBe('fire');
    expect(lesson('attack')?.scene).toBe('fire');
    expect(lesson('attack')?.prompt).toContain(`step out of a lane marked ${HAZARD_WORDS[1] ?? '?'}.`);
  });

  it('lesson 9 says a water patch puts out burning', () => {
    expect(lesson('patchWater')?.prompt).toContain('any burning goes out');
  });
});

describe('the Practice Cleanse lesson', () => {
  it('says what Cleanse costs in orbs', () => {
    const prompt = TUTORIAL_STEPS.find((s) => s.id === 'cleanse')?.prompt ?? '';
    expect(prompt).toContain(`It costs ${String(MAGIC_SPELLS[MagicSpell.Cleanse].cost / MAGIC_ORB)} orb`);
  });
});
