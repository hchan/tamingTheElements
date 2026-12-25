import { describe, expect, it } from 'vitest';
import { Cmd, createMatch, step, type Command } from '@core/index';
import { TRAP_BOMB_DEF } from '../../core/sim/systems/arcade/hit';
import { EventFx } from '../fx/event-fx';
import { actionKeyOrUnbound, DEFAULT_BINDINGS } from '../platform/input/bindings';
import { parseSimEvent, SIM_EVENT } from './tutorial';
import { tutorialLaunch } from './tutorial-setup';
import { advance, initialProgress, TRAP_HIT_ABILITY, TUTORIAL_STEPS, type TutorialProgress } from './tutorial-steps';

/** The fire scene run headless, its sim events taken through the real bridge and lesson rule. */
function practice(from: Partial<TutorialProgress> = {}) {
  const world = createMatch(tutorialLaunch(7, 'fire', { onResult: () => undefined }).setup);
  const fx = new EventFx(new Proxy({}, { get: () => () => undefined }) as never, { arcade: true, reducedMotion: () => true } as never);
  let progress: TutorialProgress = { ...initialProgress(), ...from };
  const onSim = (e: Event): void => {
    const ev = parseSimEvent(e);
    if (ev) progress = advance(progress, ev);
  };
  const run = (ticks: number, cmd: (t: number) => Command = () => 0): void => {
    window.addEventListener(SIM_EVENT, onSim);
    for (let t = 0; t < ticks; t++) fx.consume(step(world, [cmd(t), 0]));
    window.removeEventListener(SIM_EVENT, onSim);
  };
  run(160); // round intro
  return {
    run,
    /** One key press, then long enough for it to land. */
    press: (bit: Command): void => { run(400, (t) => (t === 0 ? bit : 0)); },
    card: () => TUTORIAL_STEPS[progress.index],
    lesson: () => progress.index + 1,
    /** The guard lesson is read off the action bar by tutorial.ts, and Weather is fed (see the idea's Outcome). */
    skip: (kind: 'weather' | 'guard'): void => { progress = advance(progress, { kind }); },
  };
}

const keyed = [['slot1', Cmd.primary], ['slot2', Cmd.secondary], ['trap', Cmd.trap]] as const;
/** The commands whose keys a card names, in bar order. */
const named = (prompt: string): Command[] => keyed.filter(([a]) => new RegExp(`(?:on|and) ${actionKeyOrUnbound(DEFAULT_BINDINGS, a)}\\b`).test(prompt)).map(([, c]) => c);

describe('tutorial lessons on the real sim', () => {
  it('lesson 2 advances when the player presses what its card names', () => {
    const p = practice();
    p.press(Cmd.secondary); // lesson 1: the ringed attack
    expect(p.lesson()).toBe(2);
    const card = p.card();
    const keys = named(card?.prompt ?? '').filter((c) => c !== Cmd.secondary);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) p.press(k);
    expect(p.lesson()).toBe(3);
    expect(card?.prompt).toContain('Ember Flutter');
    expect(card?.target).toEqual({ kind: 'trap' });
  });

  it('the trap id the rule waits for is the sim one', () => {
    expect(TRAP_HIT_ABILITY).toBe(TRAP_BOMB_DEF);
  });

  it('after Ember Flutter in lesson 1, a Fireball is not lesson 2 and another Ember Flutter is', () => {
    const p = practice();
    p.press(Cmd.trap);
    p.press(Cmd.secondary);
    expect(p.lesson()).toBe(2);
    p.press(Cmd.trap);
    expect(p.lesson()).toBe(3);
  });

  it('lessons 3, 4 and 6 can be finished by doing what they say', () => {
    const p = practice({ index: 2 });
    p.run(4000, (t) => (p.lesson() !== 3 ? 0 : t % 100 === 0 ? Cmd.secondary : t % 100 === 50 ? Cmd.super : 0));
    expect(p.lesson()).toBe(4);
    p.run(400);
    p.press(Cmd.secondary);
    p.press(Cmd.secondary);
    expect(p.lesson()).toBe(5);
    p.skip('weather');
    p.press(Cmd.cleanse);
    expect(p.lesson()).toBe(7);
    p.skip('guard');
    expect(p.lesson()).toBe(8);
  });

  it('lesson 8 can be finished: step onto a patch and land a hit', () => {
    const p = practice({ index: 7 });
    p.press(Cmd.dash);
    p.press(Cmd.secondary);
    expect(p.lesson()).toBe(9);
  });

  it('the idle foe finishes no lesson by itself', () => {
    const p = practice();
    p.run(6000);
    expect(p.lesson()).toBe(1);
  });
});
