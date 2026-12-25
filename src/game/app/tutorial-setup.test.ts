import { describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { TUTORIAL_SCENES } from './tutorial-steps';
import { ABILITY_CMD, IDLE_AGENT, TUTORIAL_PICK, tutorialLaunch, tutorialPick } from './tutorial-setup';

describe('tutorial setup', () => {
  it('the idle foe never presses anything and keeps no state', () => {
    expect(IDLE_AGENT.observe({} as never, 0)).toBe(0);
    expect(IDLE_AGENT.save()).toBeNull();
  });
  it('a lesson pick uses the scene hero, foe and stage on easy', () => {
    const s = TUTORIAL_SCENES.fire;
    const p = tutorialPick('fire');
    expect(p.player).toBe(s.hero);
    expect(p.enemy).toBe(s.foe);
    expect(p.stage).toBe(s.stage);
    expect(p.level).toBe('easy');
  });
  it('a hero drill scene object picks that hero, foe and stage', () => {
    const p = tutorialPick({ hero: 'curomo', foe: 'fiara', stage: 'water' });
    expect([p.player, p.enemy, p.stage]).toEqual(['curomo', 'fiara', 'water']);
    expect(tutorialLaunch(1, { hero: 'curomo', foe: 'fiara', stage: 'water' }, { onResult: () => undefined }).enemy).toBe(IDLE_AGENT);
  });
  it('the default pick is the fire scene', () => {
    expect(TUTORIAL_PICK).toEqual(tutorialPick('fire'));
  });
  it('the ability bits are the sim primary and secondary commands', () => {
    expect(ABILITY_CMD).toEqual({ primary: Cmd.primary, secondary: Cmd.secondary });
  });
  it('the launch swaps the foe for the idle agent', () => {
    const launch = tutorialLaunch(1, 'fire', { onResult: () => undefined });
    expect(launch.enemy).toBe(IDLE_AGENT);
  });
  // "Give up" there only restarted the lesson fight, and did nothing once the lessons were done.
  it('a lesson and a hero drill offer no Give up in the pause menu; Restart stays', () => {
    const onRestart = (): void => undefined;
    for (const scene of ['fire', { hero: 'curomo', foe: 'fiara', stage: 'water' }] as const) {
      const launch = tutorialLaunch(1, scene, { onRestart, onResult: () => undefined });
      expect(launch.onConcede).toBeUndefined();
      expect(launch.onRestart).toBe(onRestart);
    }
  });
});
