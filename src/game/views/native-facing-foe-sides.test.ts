import { describe, expect, it } from 'vitest';
import { looksWest } from '../assets/native-facing';
import { harness, sheetsWith } from './pose-layer-test-kit';

// Was hero-facing-sweep.spec.ts: a hero left of its foe (aim east) must be DRAWN looking east, and right of its foe (aim west) looking west.
// The resolver truth table for all 24 heroes is facing-resolver-all.test.ts; this pins the view's draw flip for the sweep's heroes, one per
// element plus the front-facing one, through the real CharacterView harness (native-facing-umbrel.test.ts does the same for umbrel).
const HEROES = ['fiara', 'abyssor', 'zephra', 'quarrak', 'echo'] as const;
const rows: [['idle', 'E']] = [['idle', 'E']];

describe('every sweep hero is drawn looking at its foe (was hero-facing-sweep e2e)', () => {
  for (const hero of HEROES) {
    it(`${hero}: left of the foe looks east, right of the foe looks west`, () => {
      const left = harness({ arcade: true, vx: 0, sprite: hero, sheets: sheetsWith(rows, hero), heroX: 100, foeX: 400 });
      left.sim.aim = 0;
      for (let i = 0; i < 5; i++) left.step(16);
      expect(looksWest(hero, left.img.flipX), `${hero} left`).toBe(false);
      const right = harness({ arcade: true, vx: 0, sprite: hero, sheets: sheetsWith(rows, hero), heroX: 400, foeX: 100 });
      right.sim.aim = 4;
      for (let i = 0; i < 5; i++) right.step(16);
      expect(looksWest(hero, right.img.flipX), `${hero} right`).toBe(true);
    });
  }
});
