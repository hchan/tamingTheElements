import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';

vi.mock('phaser', () => ({ default: {} }));

import { ABILITY_CMD, IDLE_AGENT, TUTORIAL_PICK, tutorialLaunch, tutorialPick } from './tutorial-setup';
import { TUTORIAL_SCENES } from './tutorial-steps';

describe('tutorial-setup', () => {
  it('idle agent never presses anything and keeps no state', () => {
    expect(IDLE_AGENT.observe({} as never, 1)).toBe(0);
    expect(IDLE_AGENT.save()).toBeNull();
  });

  it('tutorialPick uses the scene hero, foe and stage at easy level', () => {
    const s = TUTORIAL_SCENES.fire;
    const p = tutorialPick('fire');
    expect(p.player).toBe(s.hero);
    expect(p.enemy).toBe(s.foe);
    expect(p.stage).toBe(s.stage);
    expect(p.level).toBe('easy');
  });

  it('TUTORIAL_PICK is the fire scene pick', () => {
    expect(TUTORIAL_PICK).toEqual(tutorialPick('fire'));
  });

  it('ABILITY_CMD names the primary and secondary command bits', () => {
    expect(ABILITY_CMD).toEqual({ primary: Cmd.primary, secondary: Cmd.secondary });
  });

  it('tutorialLaunch swaps the foe for the idle agent', () => {
    const launch = tutorialLaunch(7, 'fire', { onResult: () => undefined });
    expect(launch.enemy).toBe(IDLE_AGENT);
  });
});
