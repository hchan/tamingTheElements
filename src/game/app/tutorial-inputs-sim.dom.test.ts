import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, Cmd, type CharacterId, type Command } from '@core/index';
import { commandFromHeld, snagCommand } from '../input/key-map';
import { codeLabel, DEFAULT_BINDINGS, rebind, type Bindings } from '../platform/input/bindings';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { slotIndex } from './tutorial';
import { followCard, practice, type Practice } from './tutorial-sim-testkit';
import { tutorialSteps, type TutorialStep } from './tutorial-steps';

/**
 * Two things the finishable-run test does not look at: the fire patch lesson after the round has put the hero back at its start
 * spot, and whether the key a card (or the ringed box) names really sends the command that finishes the step.
 */

/** From where the hero stands, keeps attacking until the foe is knocked out and the next round has put the hero back. */
function knockOutFromHere(p: Practice, spawn: { x: number; y: number }): void {
  for (let t = 0; t < 20000; t++) {
    p.settle();
    const me = p.fighter(0);
    const foe = p.fighter(1);
    if (t > 100 && me.x === spawn.x && me.y === spawn.y) break;
    if (t % 100 === 0) p.tick(foe.x > me.x ? Cmd.right : Cmd.left);
    p.tick(t % 30 === 0 ? Cmd.secondary : 0);
  }
  p.hold(0, 200); // the new round's intro
}

describe('lesson 8 after a new round', () => {
  it.each([1, 7, 13])('a hit from the start spot does not finish the fire patch lesson (seed %i)', (seed) => {
    const p = practice(undefined, seed);
    while (p.step()?.id !== 'guard') p.skip();
    const spawn = { x: p.fighter(0).x, y: p.fighter(0).y };
    p.walkOntoPatch();
    // Hits do not count on the Guard card, so the foe can be knocked out from the patch without leaving this lesson.
    knockOutFromHere(p, spawn);
    expect({ x: p.fighter(0).x, y: p.fighter(0).y }).toEqual(spawn);
    p.hold(Cmd.guard, 40);
    p.hold(0, 100);
    expect(p.step()?.id).toBe('patchFire');

    const life = p.fighter(1).hp;
    p.press(Cmd.secondary);
    expect(p.fighter(1).hp).toBeLessThan(life); // the hit landed, off any patch
    expect(p.step()?.id).toBe('patchFire');

    expect(followCard(p)).toBe(true); // walking onto the patch and hitting still finishes it
  });
});

/** The command a player sends by pressing the key called `name` under `b`; undefined when no key, or two different commands, go by it. */
function pressed(b: Bindings, name: string, snag: Command): Command | undefined {
  const codes = Object.values(b).flat().filter((c) => codeLabel(c) === name);
  const cmds = new Set(codes.map((c) => commandFromHeld(b, new Set([c]), false, true, snag)));
  return cmds.size === 1 ? [...cmds][0] : undefined;
}

/** The other bindings a card must still be right under: letters for both attacks and the trap. */
const LETTERS = rebind(rebind(rebind(DEFAULT_BINDINGS, 'slot1', ['KeyJ']), 'slot2', ['KeyK']), 'trap', ['KeyL']);

/** The command a step's ringed box stands for: its own for an ability box, the action's for the others. */
const wanted = (p: Practice, step: TutorialStep): Command | undefined => {
  const t = step.target;
  if (!t) return undefined;
  return t.kind === 'ability' ? p.slots()[slotIndex(p.slots(), t)]?.cmd : (Cmd as Readonly<Record<string, Command>>)[t.kind];
};

/** Every key named by the steps (on the ringed box and in the card's words) that does not send what finishes the step. */
function wrongKeys(hero: CharacterId | undefined): string[] {
  const p = practice(hero);
  const fighter = hero ?? 'fiara';
  const snag = snagCommand(ARCADE_SNAG_SLOT[fighter]);
  const wrong: string[] = [];
  const check = (b: Bindings, step: TutorialStep, name: string | undefined, where: string): void => {
    const want = wanted(p, step);
    if (name === undefined || want === undefined || pressed(b, name, snag) !== want) wrong.push(`${fighter} ${step.title}: ${where} says ${String(name)}`);
  };
  for (const b of [DEFAULT_BINDINGS, LETTERS]) {
    for (const step of hero ? heroDrillSteps(hero, b) : tutorialSteps(b)) {
      if (!step.target) continue;
      // The box's keycap reads "1 C" on a Snag box: either key throws the rope.
      if (b === DEFAULT_BINDINGS) for (const key of p.slots()[slotIndex(p.slots(), step.target)]?.label.split(' ') ?? ['']) check(b, step, key, 'the ringed box');
      // A drill's box card ends "press <key>."; lesson 2 says "on <key>.".
      const said = hero ? (step.target.kind === 'ability' ? /: press (\S+)\.$/ : undefined) : step.id === 'ability' ? / on (\S+)\. / : undefined;
      if (said) check(b, step, said.exec(step.prompt)?.[1], 'the card');
    }
  }
  return wrong;
}

describe('the keys a practice card names', () => {
  it('the lessons: every ringed box and the trap key send the command that finishes the step', () => {
    expect(wrongKeys(undefined)).toEqual([]);
  });

  it('every released hero drill: the same, with default and rebound keys', () => {
    expect(ARCADE_RACES.flatMap(wrongKeys)).toEqual([]);
  });
});
