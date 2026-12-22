import { describe, expect, it } from 'vitest';
import { createFrameResolver, generatedSheets } from './sheet-frames';
import { isNativeWest, looksWest } from './native-facing';
import { ACTIONS } from './sheet-spec';

const res = createFrameResolver(generatedSheets);
const heroes = generatedSheets.sheets.filter((s) => s.rows.length > 0).map((s) => s.sprite).sort();
/** The 6 non-vertical dir8 slots (0 E, 1 NE, 3 NW, 4 W, 5 SW, 7 SE); N (2) and S (6) are vertical. */
const SIDE_DIRS = [0, 1, 3, 4, 5, 7];
/** Heroes whose baked E row is painted looking west (see native-facing.ts); every other hero's E row looks east or head-on. */
const WEST_ART = new Set(['abyssor', 'nykra', 'umbrel', 'zephra']);
const isWestDir = (d: number): boolean => d >= 3 && d <= 5;

describe('facing resolver truth table (all heroes, all actions)', () => {
  it('covers the 24 heroes', () => {
    expect(heroes).toHaveLength(24);
  });

  for (const hero of heroes) {
    it(`${hero}: drawn sprite looks west exactly for dirs 3..5, every action`, () => {
      let checked = 0;
      for (const [action] of ACTIONS) {
        for (const d of SIDE_DIRS) {
          const f = res.resolveFrame(hero, action, d, 0);
          if (f.source === 'legacy') continue; // no sheet row for this action: drawn from legacy art, not this resolver
          checked++;
          expect(looksWest(hero, f.flipX), `${hero} ${action} dir ${String(d)}`).toBe(isWestDir(d));
          // looksWest alone cancels isNativeWest, so also pin the raw draw flip against an independent list of west-painted heroes.
          expect(f.flipX, `${hero} ${action} dir ${String(d)} raw flip`).toBe(isWestDir(d) !== WEST_ART.has(hero));
        }
      }
      expect(checked).toBeGreaterThanOrEqual(SIDE_DIRS.length * 3);
    });

    it(`${hero}: N/S keep the side of the last horizontal facing`, () => {
      // pose-frames.ts showFrame: a vertical dir reuses the last horizontal flip (hflip) instead of the resolver's flip,
      // so the drawn sprite keeps looking at the side it last faced. Model that rule against the resolver's horizontal flips.
      for (const action of ['idle', 'walk'] as const) {
        for (const last of SIDE_DIRS) {
          const lastFrame = res.resolveFrame(hero, action, last, 0);
          if (lastFrame.source === 'legacy') continue;
          const lastWest = looksWest(hero, lastFrame.flipX);
          // hflip records whether the last horizontal side was west; the vertical draw flip is hflip !== isNativeWest.
          const verticalFlip = lastWest !== isNativeWest(hero);
          expect(looksWest(hero, verticalFlip), `${hero} ${action} after dir ${String(last)}`).toBe(isWestDir(last));
          expect(verticalFlip, `${hero} ${action} after dir ${String(last)} raw`).toBe(isWestDir(last) !== WEST_ART.has(hero));
        }
      }
    });
  }
});
