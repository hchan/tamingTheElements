import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KO_DUCK_MS, SUPER_DUCK_MS } from '../../src/game/audio/arcade-cues';

/** Every ms value docs/FUN-DESIGN.md states right after `name` (none means the name is missing). */
export function statedMs(text: string, name: string): number[] {
  const flat = text.replace(/\s+/g, ' ');
  return [...flat.matchAll(new RegExp(`\`${name}\` \\(?(\\d+) ms`, 'g'))].map((m) => Number(m[1]));
}

const doc = readFileSync('docs/FUN-DESIGN.md', 'utf8');

describe('FUN-DESIGN music duck constants', () => {
  it.each([
    ['SUPER_DUCK_MS', SUPER_DUCK_MS],
    ['KO_DUCK_MS', KO_DUCK_MS],
  ] as const)('%s is stated, and every stated value equals the code value', (name, ms) => {
    const values = statedMs(doc, name);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every((v) => v === ms)).toBe(true);
  });
  it('a wrong value in the doc is caught', () => {
    const bad = doc.replaceAll(`${String(SUPER_DUCK_MS)} ms`, '1 ms');
    expect(statedMs(bad, 'SUPER_DUCK_MS').every((v) => v === SUPER_DUCK_MS)).toBe(false);
  });
});
