import { describe, expect, it } from 'vitest';
import { generatedSheets, createFrameResolver } from './sheet-frames';
import { NATIVE_FACING, looksWest, type NativeFacing } from './native-facing';

/** The 24 heroes (every sprite with sheet art), with the way its baked E row looks, judged from the atlas (see native-facing.ts). */
const DECLARED: Record<string, NativeFacing> = {
  abyssor: 'west', brazgor: 'east', curomo: 'east', cyclonius: 'east', durrok: 'east', echo: 'front', fiara: 'east', glimmaw: 'east',
  hyalia: 'east', ishimi: 'front', kindrel: 'east', lavax: 'front', morblass: 'front', nykra: 'west', ouroth: 'east', pax: 'east',
  quarrak: 'east', rokcore: 'front', sindarosa: 'east', treenoc: 'front', umbrel: 'front', vortigal: 'east', wispera: 'front', zephra: 'west',
};
const E = 0;
const W = 4;
const res = createFrameResolver(generatedSheets);

describe('hero native facing', () => {
  it('declares exactly the 24 heroes that have sheets', () => {
    const sheets = generatedSheets.sheets.filter((s) => s.rows.length > 0).map((s) => s.sprite).sort();
    expect(Object.keys(NATIVE_FACING).sort()).toEqual(sheets);
    expect(sheets).toHaveLength(24);
    expect(NATIVE_FACING).toEqual(DECLARED);
  });

  for (const [slug, native] of Object.entries(DECLARED)) {
    it(`${slug} (art looks ${native}): east shows it facing right, west facing left`, () => {
      const lookingWest = (dir: number, action: 'idle' | 'walk' | 'cast'): boolean => {
        const f = res.resolveFrame(slug, action, dir, 0);
        if (f.source === 'legacy') throw new Error(`${slug} has no sheet row`);
        return looksWest(slug, f.flipX);
      };
      // A head-on hero reads the same either way; every side-facing painting must point at the foe.
      if (native !== 'front') {
        for (const action of ['idle', 'walk', 'cast'] as const) {
          expect(lookingWest(E, action), `${slug} ${action} east`).toBe(false);
          expect(lookingWest(W, action), `${slug} ${action} west`).toBe(true);
        }
      }
      // The raw draw flip is inverted exactly for west-looking art (its E row is drawn mirrored).
      const raw = res.resolveFrame(slug, 'idle', E, 0);
      if (raw.source !== 'legacy') expect(raw.flipX).toBe(native === 'west');
    });
  }
});
