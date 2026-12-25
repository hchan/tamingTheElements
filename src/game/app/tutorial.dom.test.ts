import { afterEach, describe, expect, it, vi } from 'vitest';
import { abilitySlugAt, ARCADE_SNAG_SLOT, getCharacter, SNAG_ABILITY } from '@core/index';
import { markHeroLessonDone } from '../platform/hero-lesson-done';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { mountTutorial, SIM_EVENT, slotIndex, unmountTutorial } from './tutorial';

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

describe('tutorial finish runs once', () => {
  afterEach(() => { unmountTutorial(); vi.clearAllMocks(); window.location.hash = ''; });

  it('marks the hero lesson done once, not on every later event', () => {
    const hero = ARCADE_RACES[0];
    if (!hero) throw new Error('no released hero');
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
