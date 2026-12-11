import { describe, expect, it } from 'vitest';
import { createFrameResolver, generatedSheets, sheetKey } from './sheet-frames';

// Moved from the sprite-sheets e2e (pyramid-stage-hazards-and-sprite-sheets-down): each rigged hero in the shipped manifest is
// drawn from its own `sheet:<sprite>` texture, idle facing east (dir8 0) and south-east (dir8 7), frames idle/E#0..3 and idle/SE#0..3.
const SPRITES = ['morblass', 'rokcore', 'curomo', 'lavax', 'sindarosa', 'wispera', 'cyclonius', 'ishimi', 'echo'];

describe('the shipped sheets draw each rigged hero from its own idle rows', () => {
  const res = createFrameResolver(generatedSheets);
  it.each(SPRITES)('%s: idle east and south-east come from its own sheet texture', (sprite) => {
    expect(res.hasSheet(sprite)).toBe(true);
    for (const [dir8, row] of [[0, 'E'], [7, 'SE']] as const) {
      for (let i = 0; i < 4; i++) {
        const f = res.resolveFrame(sprite, 'idle', dir8, i * 450);
        expect(f.source).not.toBe('legacy');
        if (f.source === 'legacy') continue;
        expect(f.texture).toBe(sheetKey(sprite));
        expect(f.frame).toMatch(new RegExp(`^idle/${row}#[0-3]$`));
      }
    }
  });
});
