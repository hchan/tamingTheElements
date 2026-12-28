import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abilitySlugAt, ARCADE_SNAG_SLOT, Cmd, getCharacter, SNAG_ABILITY, type CharacterId } from '@core/index';
import { isHeroLessonDone } from '../platform/hero-lesson-done';
import { getTutorialDone } from '../platform/tutorial-setting';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { mountTutorial, SIM_EVENT, unmountTutorial } from './tutorial';
import { SUPER_HIT_ABILITY, TRAP_HIT_ABILITY } from './tutorial-steps';

/** The finished mark through the real screen and the real storage modules (the other screen tests mock them). Only Phaser is stood in for. */
const bar = vi.hoisted(() => ({ slots: [] as { kind: string; cmd: number; progress: number; highlight: boolean }[], booted: 0, walk: (): void => undefined }));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tutorial-setup', async (original) => ({ ...(await original()), tutorialLaunch: (_seed: number, _scene: unknown, o: { onWalk: () => void }) => { bar.walk = o.onWalk; return { arcadeView: () => undefined }; } }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: { arcadeView: (arena: unknown, v: unknown, alpha: number) => void }) => {
    host.append(document.createElement('canvas'));
    queueMicrotask(() => {
      launch.arcadeView({ actionBar: { screenSlots: () => [], get currentSlots() { return bar.slots; } } }, {}, 0);
      bar.booted++;
    });
    return { destroy: () => undefined, events: { once: () => undefined } };
  },
}));

const send = (kind: string, ability?: number): void => {
  window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind, ability } }));
};
/** One beat of the screen's action-bar poll. */
const poll = (): void => { vi.advanceTimersByTime(100); };

const defIdx = (slug: string): number => {
  for (let i = 0; i < 400; i++) if (abilitySlugAt(i) === slug) return i;
  throw new Error(`no def for ${slug}`);
};

const open = async (hash: string): Promise<void> => {
  window.location.hash = hash;
  const container = document.createElement('div');
  document.body.append(container);
  const before = bar.booted;
  mountTutorial(container);
  await vi.waitFor(() => { expect(bar.booted).toBeGreaterThan(before); });
};

/** Finishes one drill step as the screen sees it: a hit, a Super cast, or the box going on cooldown (heal or boost). */
function finish(hero: CharacterId, step: ReturnType<typeof heroDrillSteps>[number]): void {
  if (step.id === 'super') { send('super'); return; }
  const box = step.id === 'attack' ? 0 : 1;
  if (!step.use) {
    send('hit', defIdx(ARCADE_SNAG_SLOT[hero] === box ? SNAG_ABILITY : getCharacter(hero).abilities[box] ?? ''));
    return;
  }
  const slot = { kind: 'ability', cmd: box === 0 ? Cmd.primary : Cmd.secondary, progress: 1, highlight: false };
  bar.slots = [slot];
  poll();
  slot.progress = 0.1;
  poll();
  bar.slots = [];
}

describe('a finished practice is remembered', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  });
  afterEach(() => {
    unmountTutorial();
    vi.useRealTimers();
    bar.slots = [];
    document.body.replaceChildren();
    window.location.hash = '';
    localStorage.clear();
  });

  it('the lessons set the how-to-play mark on the last step, not before', async () => {
    await open('#tutorial');
    for (const [kind, ability] of [['hit', 3], ['hit', TRAP_HIT_ABILITY], ['super'], ['hit', SUPER_HIT_ABILITY], ['hit', 3], ['hit', 3], ['weather'], ['cleanse']] as const) send(kind, ability);
    bar.slots = [{ kind: 'guard', cmd: Cmd.guard, progress: 1, highlight: true }];
    // The bar is read once the new screen (if any) is up.
    await vi.waitFor(() => { poll(); expect(document.querySelector('#tutorialTitle')?.textContent).toContain('Lesson 8'); });
    bar.slots = [];
    send('patch');
    send('hit', 3);
    // Lessons 9 and 10 each start a fight on their own stage and want the player's own step there.
    for (const lesson of ['Lesson 9', 'Lesson 10', 'Lesson 11']) {
      await vi.waitFor(() => { expect(document.querySelector('#tutorialTitle')?.textContent).toContain(lesson); });
      if (lesson === 'Lesson 11') break;
      send('patch');
      expect(document.querySelector('#tutorialTitle')?.textContent).toContain(lesson);
      bar.walk();
    }
    expect(getTutorialDone()).toBe(false);
    send('blocked');
    expect(getTutorialDone()).toBe(true);
  });

  it('every released hero drill marks that hero, and no other, on its last step', async () => {
    const done: CharacterId[] = [];
    for (const hero of ARCADE_RACES) {
      await open(`#tutorial?hero=${hero}`);
      const steps = heroDrillSteps(hero);
      steps.forEach((step, i) => {
        if (i === steps.length - 1) expect(isHeroLessonDone(hero), `${hero} before its last step`).toBe(false);
        finish(hero, step);
      });
      done.push(hero);
      expect(ARCADE_RACES.filter((h) => isHeroLessonDone(h)), hero).toEqual(ARCADE_RACES.filter((h) => done.includes(h)));
      unmountTutorial();
      document.body.replaceChildren();
    }
  });
});
