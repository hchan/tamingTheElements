import { describe, expect, it } from 'vitest';
import { aboutModel } from './about';

// A string variable keeps `node:fs` out of the app tsconfig, which has no Node types.
const fsSpecifier: string = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, enc: 'utf8') => string };

/** CC BY art must be credited where players can see it: every entry of the shipped icons' CREDITS.txt is on About. */
describe('About credits the third-party ability icons', () => {
  const text = readFileSync('public/assets/img/hud/ability-icons-ai/CREDITS.txt', 'utf8');
  const owed = [...text.matchAll(/glyph "([^"]+)" by (\S+)/g)].map((m) => [m[1] ?? '', m[2] ?? ''] as const);

  it('finds the entries', () => {
    expect(owed.length).toBeGreaterThanOrEqual(2);
  });

  it('names the adapted Painterly Spell Icons author with the licence', () => {
    const lines = aboutModel({}).credits.filter((c) => c.includes('"Painterly Spell Icons" by J. W. Bjerk'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('CC BY 3.0');
  });

  it.each(owed)('names "%s" by %s with its licence', (glyph, author) => {
    const lines = aboutModel({}).credits.filter((c) => c.includes(`"${glyph}" by ${author}`));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('CC BY 3.0');
  });
});
