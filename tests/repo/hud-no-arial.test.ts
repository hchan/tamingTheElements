import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(__dirname, '..', '..', 'src', 'game', 'hud');

/** Font names are case-insensitive; `\b` keeps identifiers such as `ariaLabel` out. */
const usesArial = (text: string): boolean => /\barial\b/i.test(text);

const files = readdirSync(DIR).filter((f) => f.endsWith('.ts'));

describe('HUD font', () => {
  it('detects Arial in any case but not ariaLabel', () => {
    expect(usesArial("font: '12px arial'")).toBe(true);
    expect(usesArial('12px ARIAL, sans-serif')).toBe(true);
    expect(usesArial('12px Arial')).toBe(true);
    expect(usesArial('btn.ariaLabel = x')).toBe(false);
  });

  it('scans a meaningful number of HUD sources', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('no HUD source uses the Arial font; text uses HUD_FONT', () => {
    const offenders = files.filter((f) => usesArial(readFileSync(join(DIR, f), 'utf8')));
    expect(offenders, 'Fix: replace the literal Arial font with HUD_FONT (import it from ./hud-ctx, src/game/hud/hud-ctx.ts)').toEqual([]);
  });
});
