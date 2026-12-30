import { MAGIC_ENABLED, MAGIC_ORB, MAGIC_SPELLS, MagicSpell } from '@core/index';
import type { SlotKind } from '../hud/action-bar';
import { signatureTrapName } from '../hud/kit-names';
import { actionKeyLabel, DEFAULT_BINDINGS, type Bindings } from '../platform/input/bindings';

/**
 * The how-to-play lessons (lessons 1 to 11: basics, then weather, Cleanse, Guard and the four terrain patches) as data, with the pure rule that moves from one lesson to the next.
 * No Phaser, no DOM: the overlay (`ui/screens/tutorial-overlay.ts`) draws the current step and `tutorial.ts` feeds it the
 * sim events that `event-fx.ts` bridges to `tte:sim-event`.
 */

/** Which action-bar slot a lesson points at: an ability slot by its command, or a slot kind. */
export type TutorialTarget = { readonly kind: 'ability'; readonly which: 'primary' | 'secondary' } | { readonly kind: Exclude<SlotKind, 'ability'> };

export interface TutorialStep {
  readonly id: 'attack' | 'ability' | 'super' | 'element' | 'weather' | 'cleanse' | 'guard' | 'patchFire' | 'patchWater' | 'patchAir' | 'patchEarth';
  /** The hero, foe and stage the lesson is fought on; the fight restarts when the next lesson needs another one. */
  readonly scene: TutorialSceneKey;
  readonly title: string;
  readonly prompt: string;
  /** The slot to ring, or null when the lesson is about the arena itself. */
  readonly target: TutorialTarget | null;
  /** A drill step for a heal or a boost: it lands no hit, so casting it is enough (`used`). */
  readonly use?: true;
}

export type TutorialSceneKey = 'fire' | 'water' | 'air' | 'earth';
export interface TutorialScene {
  readonly hero: string;
  readonly foe: string;
  /** The arena element (`seedForStage` steers the seed to it). */
  readonly stage: TutorialSceneKey;
}

/** One scene per patch lesson: the patch only works for a hero of the stage's element (rock blocks the shots of every other one). */
export const TUTORIAL_SCENES: Readonly<Record<TutorialSceneKey, TutorialScene>> = {
  fire: { hero: 'fiara', foe: 'wispera', stage: 'fire' },
  water: { hero: 'curomo', foe: 'fiara', stage: 'water' },
  air: { hero: 'wispera', foe: 'rokcore', stage: 'air' },
  earth: { hero: 'fiara', foe: 'wispera', stage: 'earth' },
};

/**
 * What the sim told us, as bridged by `simEventBridge` and `lessonBridge` in `fx/sim-event-bridge.ts`, plus two seen by `tutorial.ts`
 * on the action bar, where no event comes: `guard` (the Guard slot lit up; a practice foe never hits, so there is no `guarded` event)
 * and `used` (the slot of a `use` step went on cooldown: a heal or boost was cast). `walk` is the
 * player's own move or dash press (`onWalk` in tutorial-setup.ts).
 */
export type TutorialEvent =
  | { readonly kind: 'hit'; readonly ability: number }
  | { readonly kind: 'super' | 'weather' | 'cleanse' | 'guard' | 'used' | 'patch' | 'patchLeft' | 'heal' | 'blocked' | 'diverted' | 'round' | 'walk' };

export interface TutorialProgress {
  /** Index into `TUTORIAL_STEPS`; equal to its length once every lesson is done. */
  readonly index: number;
  /** Hits landed in the current lesson (lesson 4 wants two). */
  readonly hits: number;
  /** The hero stands on a patch of its element (patch lessons). */
  readonly onPatch: boolean;
  /** The player has walked or dashed in the current lesson: the stage changes on its own, so a patch can appear under an idle hero. */
  readonly walked: boolean;
}

/** Fire beats air, air beats earth, earth beats water, water beats fire; the stronger element deals x1.25. */
export const ELEMENT_LINE = 'Fire beats air, air beats earth, earth beats water, water beats fire. The stronger element deals 25% more.';

export const TUTORIAL_HERO = TUTORIAL_SCENES.fire.hero;
export const TUTORIAL_FOE = TUTORIAL_SCENES.fire.foe;
/** `hitConfirmed.ability` of a fire trap's burst (core's `TRAP_BOMB_DEF`, not exported from `@core/index`; the real-sim test in tutorial-lessons-sim.dom.test.ts holds them together). */
export const TRAP_HIT_ABILITY = 0x102;
/** `hitConfirmed.ability` of every Super hit (core's `SUPER_DEF`, not exported either; held by the same test). */
export const SUPER_HIT_ABILITY = 0x100;
/** Lesson 4: how many hits on the weaker element show the bonus. */
export const ELEMENT_HITS = 2;

/** View side of the air-divert sim flag (TERRAIN_AIR_DIVERT_ENABLED, live since SIM_VERSION 157): lesson 10 also says shots bend in air patches. */
export const AIR_DIVERT_VIEW_ENABLED = true;

/** The air-patch lesson text (pure, so a test can build it with the flag on). */
export function patchAirPrompt(divert: boolean): string {
  const base = 'On an air stage, an air hero standing on a patch moves faster. Walk onto a patch and feel the speed.';
  return divert ? `${base} Shots by heroes of other elements bend down in it.` : base;
}

/** View side of the fire-burn sim flag (TERRAIN_FIRE_BURN_ENABLED, live since SIM_VERSION 164): lesson 8 and Help also say a fire patch burns other elements. */
export const FIRE_BURN_VIEW_ENABLED = true;
export const FIRE_BURN_LINE = 'A hero of another element standing on a fire patch is burned.';

/** The fire-patch lesson text (pure, so a test can build it with the flag on or off). */
export function patchFirePrompt(burn: boolean): string {
  const base = 'On a fire stage, a fire hero standing on a glowing patch burns hotter: attacks deal double damage. Walk onto a patch and land a hit.';
  return burn ? `${base} ${FIRE_BURN_LINE}` : base;
}

/** Lesson 2 text from the live bindings. The lesson hero's other ability box is a heal and Charge does nothing for her, so it teaches her trap. */
export function abilityPrompt(b: Bindings): string {
  const trap = signatureTrapName(TUTORIAL_HERO) ?? 'your trap';
  const key = actionKeyLabel(b, 'trap');
  // The box answers a mouse click, so the lesson can still be finished with every Trap key taken.
  const how = key === undefined ? `${trap}. No key is set for Trap: click the slot, or set a key in Settings.` : `${trap} on ${key}.`;
  return `Now press the highlighted slot, ${how} It costs a little health, flies at the foe and bursts. If it fades before it arrives, move closer and try again.`;
}

/** The lessons with their key-bearing text built from `b`. */
export const tutorialSteps = (b: Bindings): readonly TutorialStep[] => TUTORIAL_STEPS_BASE.map((s) => (s.id === 'ability' ? { ...s, prompt: abilityPrompt(b) } : s));

const CLEANSE_ORBS = MAGIC_SPELLS[MagicSpell.Cleanse].cost / MAGIC_ORB;
/** Practice fights run with magic when it is on (tutorial-setup.ts goes through the normal match setup). */
const CLEANSE_PRICE = MAGIC_ENABLED ? ` It costs ${String(CLEANSE_ORBS)} ${CLEANSE_ORBS === 1 ? 'orb' : 'orbs'}.` : '';

const TUTORIAL_STEPS_BASE: readonly TutorialStep[] = [
  { id: 'attack', scene: 'fire', title: 'Lesson 1: Attack', prompt: 'Hit the training foe with the highlighted attack: face it and press the key or button. Stages have hazards too: here, step out of a lane marked LAVA.', target: { kind: 'ability', which: 'secondary' } },
  { id: 'ability', scene: 'fire', title: 'Lesson 2: Abilities', prompt: abilityPrompt(DEFAULT_BINDINGS), target: { kind: 'trap' } },
  { id: 'super', scene: 'fire', title: 'Lesson 3: Super', prompt: 'Landing hits fill the Super bar. When the Super slot lights up, press it.', target: { kind: 'super' } },
  { id: 'element', scene: 'fire', title: 'Lesson 4: Elements', prompt: `Your hero is fire and the foe is air. ${ELEMENT_LINE} Land two hits.`, target: null },
  { id: 'weather', scene: 'fire', title: 'Lesson 5: Weather', prompt: 'Casting attacks fills the Weather bar. Move close to the foe and keep casting: from far away your shots grow and knock it out before the bar is full. When the Weather slot lights up, press it: the sky changes for a while and favours one element.', target: { kind: 'weather' } },
  { id: 'cleanse', scene: 'fire', title: 'Lesson 6: Cleanse', prompt: `Cleanse removes slows, roots and other debuffs from you, and it has its own cooldown.${CLEANSE_PRICE} Press the highlighted Cleanse slot.`, target: { kind: 'cleanse' } },
  { id: 'guard', scene: 'fire', title: 'Lesson 7: Guard', prompt: 'Guard cuts the damage you take while it is held, and the bar drains as it takes hits. Hold the highlighted Guard slot.', target: { kind: 'guard' } },
  { id: 'patchFire', scene: 'fire', title: 'Lesson 8: Fire patch', prompt: patchFirePrompt(FIRE_BURN_VIEW_ENABLED), target: null },
  { id: 'patchWater', scene: 'water', title: 'Lesson 9: Water patch', prompt: 'On a water stage, a water hero standing on a patch heals a little every second, and any burning goes out. Walk onto a patch.', target: null },
  { id: 'patchAir', scene: 'air', title: 'Lesson 10: Air patch', prompt: patchAirPrompt(AIR_DIVERT_VIEW_ENABLED), target: null },
  { id: 'patchEarth', scene: 'earth', title: 'Lesson 11: Rock patch', prompt: 'On an earth stage, the rocks block everyone but earth heroes: they stop walkers and shots. Fire an attack into a rock.', target: null },
];

/** The lessons under the default keys; the live screen uses `tutorialSteps(getBindings())`. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = tutorialSteps(DEFAULT_BINDINGS);

export const initialProgress = (): TutorialProgress => ({ index: 0, hits: 0, onPatch: false, walked: false });
export const isFinished = (p: TutorialProgress): boolean => p.index >= TUTORIAL_STEPS.length;
export const currentStep = (p: TutorialProgress): TutorialStep | undefined => TUTORIAL_STEPS[p.index];

/** A scene change restarts the fight (tutorial.ts), so the patch flag clears then; within one scene the hero keeps standing where it was. */
const next = (p: TutorialProgress, patch: Partial<TutorialProgress> = {}): TutorialProgress => ({
  ...p,
  index: p.index + 1,
  hits: 0,
  walked: false,
  onPatch: TUTORIAL_STEPS[p.index + 1]?.scene === TUTORIAL_STEPS[p.index]?.scene ? p.onPatch : false,
  ...patch,
});

/** The lesson after one more event; events that do not belong to the current lesson leave it as it was. */
export function advance(p: TutorialProgress, e: TutorialEvent): TutorialProgress {
  const step = currentStep(p);
  if (!step) return p;
  // Where the hero stands is tracked in every lesson, so a patch it already stands on counts for the patch lessons.
  if (e.kind === 'walk') p = { ...p, walked: true };
  else if (e.kind === 'patch') p = { ...p, onPatch: true };
  // A new round (or a restarted fight) puts the hero back at its start spot with no `patchLeft`; `patch` comes again if it stands on one.
  else if (e.kind === 'patchLeft' || e.kind === 'round') p = { ...p, onPatch: false };
  switch (step.id) {
    case 'attack':
      return e.kind === 'hit' ? next(p) : p;
    case 'ability':
      return e.kind === 'hit' && e.ability === TRAP_HIT_ABILITY ? next(p) : p;
    case 'super':
      return e.kind === 'super' ? next(p) : p;
    case 'element': {
      // The Super of lesson 3 is still landing when this lesson starts; its hits are not the player's two.
      if (e.kind !== 'hit' || e.ability === SUPER_HIT_ABILITY) return p;
      const hits = p.hits + 1;
      return hits >= ELEMENT_HITS ? next(p) : { ...p, hits };
    }
    case 'weather':
      return e.kind === 'weather' ? next(p) : p;
    case 'cleanse':
      return e.kind === 'cleanse' ? next(p) : p;
    case 'guard':
      return e.kind === 'guard' ? next(p) : p;
    case 'patchFire':
      return e.kind === 'hit' && p.onPatch ? next(p, { onPatch: false }) : p;
    case 'patchAir':
      return (p.onPatch && p.walked) || e.kind === 'diverted' ? next(p, { onPatch: false }) : p;
    case 'patchWater':
      return p.onPatch && p.walked ? next(p, { onPatch: false }) : p;
    case 'patchEarth':
      return e.kind === 'blocked' ? next(p) : p;
  }
}
