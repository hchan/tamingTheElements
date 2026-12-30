import { describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, EntityFlag, METER_MAX, RACE_SUPERS, ROUND_INTRO_TICKS, RoundPhase, SIM_VERSION,
  SimEventKind, characterId, createMatch, createRenderView, step,
} from '@core/index';
import { createSuperAreas } from './super-area';

/**
 * A caster who falls with no teammate left ends the round with the sim frozen: no `superEnded` comes until the round reset,
 * so the fight view must not leave its damage area lying over the K.O.
 */
describe('a super area whose caster is knocked out', () => {
  for (const hero of Object.keys(RACE_SUPERS)) {
    it(`${hero} leaves nothing on screen through the round end`, () => {
      const world = createMatch({
        simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
        p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('echo'), xp: 1 }],
      });
      const view = createRenderView(world);
      for (let t = 0; t < ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
      const s = world.state;
      s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
      s.x[0] = 700; s.y[0] = 360; s.dir[0] = 0;
      s.x[1] = 1850;
      const areas = createSuperAreas(view);
      for (let i = 0; i < 200 && areas.areas().length === 0; i++) areas.consume(step(world, [i === 0 ? Cmd.super : 0, 0]));
      expect(areas.areas()).toHaveLength(1);

      s.hp[0] = 0;
      let ended = false;
      let over = 0;
      for (let i = 0; i < 100 && !ended; i++) {
        const events = step(world, [0, 0]);
        areas.consume(events);
        ended = events.some((e) => e.kind === SimEventKind.roundStarted);
        if (((s.flags[0] ?? 0) & EntityFlag.dead) === 0 || view.arcade()?.phase === RoundPhase.fight) continue;
        over++;
        expect(areas.areas(), `tick ${String(i)} of the round end`).toEqual([]);
      }
      expect(over).toBeGreaterThan(0);
    });
  }
});
