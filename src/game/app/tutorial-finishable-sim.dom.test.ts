import { describe, expect, it } from 'vitest';
import { abilitySlugAt, ARCADE_SNAG_SLOT, Cmd, getCharacter } from '@core/index';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { SIM_EVENT } from './tutorial';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { tutorialSteps } from './tutorial-steps';
import { followCard, practice, type Practice } from './tutorial-sim-testkit';

/** Every lesson and drill played by doing only what its card says (tutorial-sim-testkit.ts), on the real sim. */

/** Runs the lessons before `id` by following their cards. */
function upTo(p: Practice, id: string): void {
  while (p.step() && p.step()?.id !== id) expect(followCard(p), `lesson ${String(p.index() + 1)}`).toBe(true);
}

describe('tutorial lessons can be finished by following their cards', () => {
  it.each([1, 2, 3])('seed %i: lesson 4 waits for the player, not for the rest of the Super from lesson 3', (seed) => {
    const p = practice(undefined, seed);
    upTo(p, 'element');
    p.hold(0, 600);
    expect(p.step()?.id).toBe('element');
  });

  it.each([1, 7])('seed %i: lessons 1 to 11', (seed) => {
    const p = practice(undefined, seed);
    while (p.step()) expect(followCard(p), `lesson ${String(p.index() + 1)}`).toBe(true);
    expect(p.index()).toBe(p.steps.length);
  });

  it('lesson 5 (Weather) card says to stand close: from the start spot the foe is knocked out before the bar ever fills', () => {
    const p = practice();
    while (p.step() && p.step()?.id !== 'weather') p.skip();
    expect(p.step()?.prompt).toContain('Move close to the foe');
    for (let n = 0; n < 120; n++) {
      p.settle();
      p.press(p.weatherCharge() >= 1000 ? Cmd.weather : Cmd.secondary, 32);
    }
    expect(p.step()?.id).toBe('weather');
    expect(followCard(p)).toBe(true); // the same fight, walking close first
  });
});

describe('no lesson finishes on its own', () => {
  const TEN_MINUTES = 10 * 60 * 50;
  const lessons = tutorialSteps(DEFAULT_BINDINGS);
  // The lessons of one stage share its fight (hands off, same seed), so it is played once and each of them judged on it.
  const runs = new Map<string, number[]>();
  const finishedOn = (scene: string): number[] => {
    let done = runs.get(scene);
    if (!done) runs.set(scene, (done = practice(undefined, 3).idle(lessons.flatMap((s, i) => (s.scene === scene ? [i] : [])), TEN_MINUTES)));
    return done;
  };
  it.each(lessons.map((s, i) => [i + 1, s.id, s.scene] as const))('lesson %i (%s): ten minutes without a press', (n, _id, scene) => {
    expect(finishedOn(scene)).not.toContain(n - 1);
  });
});

const TWO_MINUTES = 2 * 60 * 50;

describe('hero drills can be finished by following their cards', () => {
  it.each(ARCADE_RACES)('%s', (hero) => {
    const p = practice(hero);
    while (p.step()) expect(followCard(p), `${hero} step ${String(p.index() + 1)}`).toBe(true);
    expect(p.index()).toBe(3);
  });

  // Two minutes is far longer than any cooldown, and the fight restarts as it does on screen if a round ends.
  it.each(ARCADE_RACES)('%s: no step finishes without a press', (hero) => {
    const steps = heroDrillSteps(hero);
    const finished = practice(hero, 3).idle(steps.map((_, i) => i), TWO_MINUTES);
    expect(finished.map((i) => `${hero} ${String(steps[i]?.title)}`)).toEqual([]);
  });

  // A held key casts again the tick the cooldown ends, so the bar is never seen ready. The player tries the self-cast
  // early, lands the first step and keeps pressing: the second step must still see a cast.
  const lateUses = ARCADE_RACES.filter((hero) => heroDrillSteps(hero)[1]?.use);
  it.each(lateUses)('%s: a self-cast key held from the step before still finishes its step', (hero) => {
    const p = practice(hero);
    p.approach(0);
    p.tick(Cmd.secondary);
    for (let t = 0; t < 600 && p.index() === 0; t++) p.tick(Cmd.secondary | (t % 30 < 4 ? Cmd.primary : 0));
    expect(p.index(), 'step 1').toBe(1);
    p.hold(Cmd.secondary, 3000);
    expect(p.index(), 'step 2').toBe(2);
  });

  it('asks for a cast, not a hit, on exactly the boxes whose ability lands none', () => {
    const uses = ARCADE_RACES.flatMap((hero) => heroDrillSteps(hero).filter((s) => s.use).map((s) => ({ hero, box: s.id === 'attack' ? 0 : 1 })));
    // Pinned: a hero or ability change that adds or removes a heal or boost box shows up here.
    expect(uses.map((u) => `${u.hero} ${getCharacter(u.hero).abilities[u.box] ?? ''}`).sort()).toEqual([
      'brazgor molten-hide',
      'fiara fire-heal',
      'lavax fire-dance',
      'pax adrenaline',
      'rokcore rock-armour',
      'sindarosa translucent-flame',
      'umbrel mycelium-mend',
      'zephra skitter',
    ]);
    for (const { hero, box } of uses) {
      expect(ARCADE_SNAG_SLOT[hero], hero).not.toBe(box);
      const slug = getCharacter(hero).abilities[box];
      const p = practice(hero);
      const hits: string[] = [];
      const onSim = (e: Event): void => {
        const d = (e as CustomEvent<{ kind: string; ability?: number }>).detail;
        if (d.kind === 'hit') hits.push(abilitySlugAt(d.ability ?? -1));
      };
      window.addEventListener(SIM_EVENT, onSim);
      p.approach(0);
      p.press(box === 0 ? Cmd.primary : Cmd.secondary, 200);
      window.removeEventListener(SIM_EVENT, onSim);
      expect(hits, `${hero} ${String(slug)}`).not.toContain(slug);
    }
  });
});
