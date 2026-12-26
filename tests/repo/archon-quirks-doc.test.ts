import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PROJECTILE_FALLOFF, PROJECTILE_FALLOFF_ENABLED, STILL_CAST_ENABLED, STILL_CAST_TICKS } from '../../src/core/sim/arcade-numbers';
import { CAST_ABORT_ENABLED, CAST_ABORT_SHOT_WINDOW_TICKS } from '../../src/core/sim/systems/arcade/cast-abort';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const FULL = readFileSync(`${ROOT}docs/FUN-DESIGN.md`, 'utf8');
const SECTION = FULL.split(/^### 2\.33 /m)[1]?.split(/^#{2,3} /m)[0] ?? '';

/** The section bullet that mentions the given flag name in backticks. */
function bullet(text: string, flag: string): string {
  return text.split(/^- /m).find((b) => b.includes(`\`${flag}\``)) ?? '';
}

describe('FUN-DESIGN 2.33 matches the Archon quirk flags', () => {
  it('the section exists', () => {
    expect(SECTION.length).toBeGreaterThan(0);
  });

  it('the live Guard feint is documented as on, with its shot window', () => {
    expect(CAST_ABORT_ENABLED).toBe(true);
    const b = bullet(SECTION, 'CAST_ABORT_ENABLED');
    expect(b).toMatch(/On\.\s*$/);
    expect(b).toContain(`\`CAST_ABORT_SHOT_WINDOW_TICKS\` = ${String(CAST_ABORT_SHOT_WINDOW_TICKS)} ticks`);
  });

  it.each([
    ['STILL_CAST_ENABLED', STILL_CAST_ENABLED],
    ['PROJECTILE_FALLOFF_ENABLED', PROJECTILE_FALLOFF_ENABLED],
  ])('%s is documented and is off', (name, value) => {
    expect(value).toBe(false);
    const b = bullet(SECTION, name);
    expect(b, name).not.toBe('');
    expect(b).toMatch(/Off\.\s*$/);
  });

  it('the still-cast tick count and the falloff entries agree', () => {
    expect(bullet(SECTION, 'STILL_CAST_ENABLED')).toContain(`\`STILL_CAST_TICKS\` = ${String(STILL_CAST_TICKS)} ticks`);
    expect(bullet(SECTION, 'STILL_CAST_ENABLED')).toContain('Fire Blast');
    expect(Object.keys(PROJECTILE_FALLOFF)).toEqual(['icicles']);
    expect(bullet(SECTION, 'PROJECTILE_FALLOFF_ENABLED')).toContain('`icicles` only');
  });

  it('a flipped flag in the doc text is detected', () => {
    expect(bullet(SECTION, 'STILL_CAST_ENABLED').replace('Off.', 'On.')).not.toMatch(/Off\.\s*$/);
  });
});
