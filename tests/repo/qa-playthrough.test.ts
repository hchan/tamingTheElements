import { describe, expect, it } from 'vitest';
import { roundsWon, shotPath, superScript, swingScript, tagSwapError } from '../../tools/qa/playthrough-pure';

// tools/qa/playthrough.ts imports Playwright and runs main() on import, so only its pure helpers are tested here.
describe('QA playthrough pure helpers', () => {
  it('shotPath names a beat with the viewport size', () => {
    expect(shotPath('/o', 'super-cutin', { width: 1280, height: 720 })).toBe('/o/super-cutin-1280x720.png');
  });

  it('superScript presses the super bit and only sets the foe to 1 HP when ko', () => {
    const ko = superScript(3, 5, true, 8192, 90);
    expect(ko).toContain('a.place(3, 300, 360, 0)');
    expect(ko).toContain('a.place(5, 900, 360, 4)');
    expect(ko).toContain('a.setMeter(0, 1000)');
    expect(ko).toContain('a.setHp(5, 1);');
    expect(ko).toContain('a.step(1, [8192, 0]); a.step(90);');
    expect(superScript(3, 5, false, 8192, 5)).not.toContain('setHp');
  });

  it('swingScript presses the primary bit for one tick', () => {
    const s = swingScript(1, 2, 16);
    expect(s).toContain('a.step(1, [16, 0]); a.step(1);');
    expect(s).toContain('a.place(1, 300, 360, 0)');
    expect(s).toContain('a.place(2, 900, 360, 4)');
  });

  it('roundsWon compares the player win count and treats a missing report as zero', () => {
    expect(roundsWon(undefined, 1)).toBe(false);
    expect(roundsWon({ won: [] }, 1)).toBe(false);
    expect(roundsWon({ won: [0, 2] }, 1)).toBe(false);
    expect(roundsWon({ won: [1, 0] }, 1)).toBe(true);
    expect(roundsWon({ won: [2, 0] }, 1)).toBe(true);
    expect(roundsWon({ won: [1, 0] }, 2)).toBe(false);
  });

  it('tagSwapError accepts only the TAG! call and describes anything else', () => {
    const size = { width: 1280, height: 720 };
    expect(tagSwapError({ call: 'TAG!' }, size)).toBeUndefined();
    expect(tagSwapError({ call: 'tag' }, size)).toBe('tag swap not reached at 1280x720: {"call":"tag"}');
    expect(tagSwapError(undefined, size)).toBe('tag swap not reached at 1280x720: undefined');
  });
});
