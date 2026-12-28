import { afterEach, describe, expect, it, vi } from 'vitest';
import { abilitySlugAt, ARCADE_SNAG_SLOT, Cmd, getCharacter, SNAG_ABILITY } from '@core/index';
import { markHeroLessonDone } from '../platform/hero-lesson-done';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { barWatcher, mountTutorial, SIM_EVENT, slotIndex, unmountTutorial } from './tutorial';

vi.mock('../platform/hero-lesson-done');

describe('tutorial mount', () => {
  afterEach(() => { unmountTutorial(); });

  it('adds a #battle node on mount (no WebGL in happy-dom shows the error) and removes it on unmount', () => {
    const container = document.createElement('div');
    document.body.append(container);
    mountTutorial(container);
    expect(container.querySelector('#battle')).not.toBeNull();
    unmountTutorial();
    expect(container.querySelector('#battle')).toBeNull();
    container.remove();
  });

  it('remount replaces the previous battle node', () => {
    const container = document.createElement('div');
    mountTutorial(container);
    mountTutorial(container);
    expect(container.querySelectorAll('#battle')).toHaveLength(1);
  });

  it('leaves on Escape again after leaving and coming back, and not in between', () => {
    const container = document.createElement('div');
    const escape = (): void => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); };
    const visit = (): void => { window.location.hash = 'tutorial'; mountTutorial(container); };
    visit();
    escape();
    expect(window.location.hash).toBe('#help');
    unmountTutorial();
    window.location.hash = 'menu';
    escape();
    expect(window.location.hash).toBe('#menu');
    visit();
    escape();
    expect(window.location.hash).toBe('#help');
    window.location.hash = '';
  });

  it('slotIndex finds a slot by kind', () => {
    expect(slotIndex([{ kind: 'attack', cmd: 0 }, { kind: 'guard', cmd: 1 }] as never, { kind: 'guard' } as never)).toBe(1);
  });
});

describe('barWatcher', () => {
  const step = { id: 'attack', scene: 'fire', title: 't', prompt: 'p', target: { kind: 'ability', which: 'primary' }, use: true } as const;
  const bar = (progress: number) => [{ kind: 'ability', cmd: Cmd.primary, progress }] as never;

  it('says used when the slot of a use step goes from ready to cooling, only on that step', () => {
    const seen = barWatcher();
    expect(seen(step, 0, bar(0.4))).toBeUndefined(); // already cooling when the step came up
    expect(seen(step, 0, bar(1))).toBeUndefined();
    expect(seen(step, 0, bar(0.1))).toEqual({ kind: 'used' });
    expect(seen(step, 1, bar(0.1))).toBeUndefined(); // the next step has not seen it ready
  });

  it('says used when a slot that was never seen ready starts its cooldown again', () => {
    const seen = barWatcher();
    expect(seen(step, 0, bar(0.5))).toBeUndefined();
    expect(seen(step, 0, bar(0.9))).toBeUndefined(); // only cooling down
    expect(seen(step, 0, bar(0.05))).toEqual({ kind: 'used' }); // cast again between two polls
  });

  it('says nothing for a step that wants a hit', () => {
    const seen = barWatcher();
    const hitStep = { ...step, use: undefined } as never;
    expect(seen(hitStep, 0, bar(1))).toBeUndefined();
    expect(seen(hitStep, 0, bar(0))).toBeUndefined();
  });
});

describe('tutorial finish runs once', () => {
  afterEach(() => { unmountTutorial(); vi.clearAllMocks(); window.location.hash = ''; });

  it('marks the hero lesson done once, not on every later event', () => {
    // A hero whose boxes all want a hit: a heal or boost box is seen on the action bar, which there is none of here.
    const hero = ARCADE_RACES.find((h) => heroDrillSteps(h).every((s) => !s.use));
    if (!hero) throw new Error('no released hero with two hitting boxes');
    window.location.hash = `#tutorial?hero=${hero}`;
    const container = document.createElement('div');
    document.body.append(container);
    mountTutorial(container);
    const defIdx = (slug: string): number => {
      for (let i = 0; i < 400; i++) if (abilitySlugAt(i) === slug) return i;
      throw new Error(`no def for ${slug}`);
    };
    const send = (detail: { kind: string; ability?: number }): void => { window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail })); };
    for (const step of heroDrillSteps(hero)) {
      if (step.id === 'super') { send({ kind: 'super' }); continue; }
      const box = step.id === 'attack' ? 0 : 1;
      const slug = ARCADE_SNAG_SLOT[hero] === box ? SNAG_ABILITY : getCharacter(hero).abilities[box];
      send({ kind: 'hit', ability: defIdx(slug ?? '') });
    }
    send({ kind: 'hit' });
    send({ kind: 'hit' });
    expect(markHeroLessonDone).toHaveBeenCalledTimes(1);
    container.remove();
  });
});
