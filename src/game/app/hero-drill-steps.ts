import { abilitySlugAt, ARCADE_SNAG_SLOT, getCharacter, SNAG_ABILITY, type CharacterId } from '@core/index';
import { lessonsFor } from '@ui/screens/ability-lessons';
import { ARCADE_RACES } from './arcade-pick';
import type { TutorialEvent, TutorialProgress, TutorialScene, TutorialSceneKey, TutorialStep } from './tutorial-steps';

/**
 * The per-hero drill as pure data and rule (no Phaser, no DOM; wiring into the tutorial route is a later slice): one step per
 * ability box of a hero (from its `lessonsFor` line and tip), then one Super step. `TutorialStep`-shaped so the overlay can draw
 * it as is: box 0 uses id 'attack' and the primary slot, box 1 id 'ability' and the secondary slot (the order `promptFor` uses).
 */

/** A fixed practice foe for each hero element: one of the element the hero beats, so the drill hits for the bonus. */
const FOE_FOR: Readonly<Record<TutorialSceneKey, string>> = { fire: 'wispera', air: 'rokcore', earth: 'curomo', water: 'fiara' };

const BOX_ID = ['attack', 'ability'] as const;
const BOX_WHICH = ['primary', 'secondary'] as const;

const elementOf = (hero: CharacterId): TutorialSceneKey => {
  const e = getCharacter(hero).element;
  return e === 'void' ? 'fire' : e;
};

const lessonName = (hero: CharacterId, box: number): string =>
  ARCADE_SNAG_SLOT[hero] === box
    ? 'Snag'
    : (getCharacter(hero).abilities[box] ?? '')
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

/** The scene of a hero's drill: the hero on its own element's stage against the fixed foe of the element it beats. */
export function heroDrillScene(hero: CharacterId): TutorialScene {
  const stage = elementOf(hero);
  return { hero, foe: FOE_FOR[stage], stage };
}

/** The drill of `hero`: a step per ability box that has a lesson, then Super. */
export function heroDrillSteps(hero: CharacterId): readonly TutorialStep[] {
  const stage = elementOf(hero);
  const steps: TutorialStep[] = [];
  lessonsFor(hero).forEach((lesson, box) => {
    const id = BOX_ID[box];
    const which = BOX_WHICH[box];
    if (!lesson || !id || !which) return;
    steps.push({ id, scene: stage, title: `Drill ${String(steps.length + 1)}: ${lessonName(hero, box)}`, prompt: `${lesson.line} Try: ${lesson.tip}`, target: { kind: 'ability', which } });
  });
  steps.push({ id: 'super', scene: stage, title: `Drill ${String(steps.length + 1)}: Super`, prompt: 'Landing hits fills the Super bar. When the Super slot lights up, press it.', target: { kind: 'super' } });
  return steps;
}

/**
 * The drill after one more event. A hit event's `ability` is an ability-def index (`hitConfirmed.ability`, see `abilitySlugAt`),
 * so a box step completes on a hit whose slug is that box's ability; the Snag box
 * completes on a hit of the rope (`SNAG_ABILITY`, which every Snag hero throws from its Snag slot; seen in a real run, not a 0x100 trap hit). The Super step completes on a 'super' event. Anything else leaves the drill as it was.
 */
export function advanceDrill(p: TutorialProgress, hero: CharacterId, steps: readonly TutorialStep[], e: TutorialEvent, slugAt: (defIdx: number) => string = abilitySlugAt): TutorialProgress {
  const step = steps[p.index];
  if (!step) return p;
  const done = { ...p, index: p.index + 1, hits: 0 };
  if (step.id === 'super') return e.kind === 'super' ? done : p;
  if (e.kind !== 'hit') return p;
  const box = step.id === 'attack' ? 0 : 1;
  const want = ARCADE_SNAG_SLOT[hero] === box ? SNAG_ABILITY : getCharacter(hero).abilities[box];
  return slugAt(e.ability) === want ? done : p;
}

/** The hero of a `#tutorial?hero=<slug>` hash, or undefined for the plain lessons (and for an unknown or unreleased slug). */
export function drillHeroFromHash(hash: string): CharacterId | undefined {
  const q = hash.indexOf('?');
  if (q < 0) return undefined;
  const slug = new URLSearchParams(hash.slice(q + 1)).get('hero');
  return ARCADE_RACES.find((r) => r === slug);
}

/** The hash of a hero's Practise route. */
export const drillHash = (hero: CharacterId): string => `#tutorial?hero=${hero}`;
