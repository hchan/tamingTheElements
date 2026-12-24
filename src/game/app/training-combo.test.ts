import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step, type MatchSetup } from '@core/index';
import { ComboTracker, comboText } from './training-combo';

describe('training combo readout', () => {
  it('text before and after a combo', () => {
    expect(comboText(undefined)).toBe('Combo: none');
    expect(comboText({ hits: 1, damage: 4.4 })).toBe('Combo: 1 hit, 4 damage');
    expect(comboText({ hits: 3, damage: 20.6 })).toBe('Combo: 3 hits, 21 damage');
  });

  it('follows a live combo and re-reports it once when it ends', () => {
    const t = new ComboTracker();
    expect(t.update(0, 0)).toBeUndefined();
    expect(t.update(1, 5)).toEqual({ hits: 1, damage: 5 });
    expect(t.update(1, 5)).toBeUndefined();
    expect(t.update(2, 9)).toEqual({ hits: 2, damage: 9 });
    expect(t.update(0, 0)).toEqual({ hits: 2, damage: 9, ended: true });
    expect(t.update(0, 0)).toBeUndefined();
  });

  it('team 0 (the player, command slot 0) is the combo attacker in a real stepped fight against a standing dummy', () => {
    const setup: MatchSetup = {
      simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }],
      p2: [{ character: characterId('rokcore'), xp: 1 }],
    };
    const world = createMatch(setup);
    for (let t = 0; t <= ROUND_INTRO_TICKS; t++) step(world, [0, 0]); // play the intro out (the testkit is not importable outside core)
    const s = world.state;
    s.x[0] = 500; s.y[0] = 300; s.x[1] = 560; s.y[1] = 300; s.dir[0] = 0;
    s.hp[1] = 10_000;
    const view = createRenderView(world);
    const tracker = new ComboTracker();
    let readout;
    let sawOpponentCombo = false;
    for (let t = 0; t < 200 && !readout; t++) {
      step(world, [t < 120 ? Cmd.primary : 0, 0]);
      const ar = view.arcade();
      if (ar && ar.comboHits[1] > 0) sawOpponentCombo = true;
      if (ar && ar.comboHits[0] > 0) readout = tracker.poll(view);
    }
    expect(sawOpponentCombo).toBe(false);
    expect(readout?.hits).toBe(1);
    expect(readout?.damage).toBeGreaterThan(0);
  });
});
