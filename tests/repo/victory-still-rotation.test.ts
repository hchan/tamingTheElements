import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';
import { PINNED, ROTATION_SLOTS, fightsFor } from '../e2e/support/victory-still-rotation';

const spec = readFileSync(resolve(repoRoot, 'tests/e2e/victory-still.spec.ts'), 'utf8');
const block = /const FIGHTS: Record<string, Fight> = \{([\s\S]*?)\n\};/.exec(spec)?.[1] ?? '';
const IDS = [...block.matchAll(/^ {2}'([a-z-]+)':/gm)].map((m) => m[1] as string);

describe('victory-still UTC-day rotation', () => {
  it('reads the fight ids from the spec and the pins exist', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(10);
    for (const p of PINNED) expect(IDS, p).toContain(p);
    expect(PINNED).toContain('nykra-ko');
  });
  it('the spec uses the rotation and gates every loop on it', () => {
    expect(spec).toContain('fightsFor(Object.keys(FIGHTS)');
    expect(spec.match(/if \(runs\(/g)?.length).toBe(5);
  });
  it('the same day gives the same subset, a strict subset by default', () => {
    expect(fightsFor(IDS, 20_000, false)).toEqual(fightsFor(IDS, 20_000, false));
    expect(fightsFor(IDS, 20_000, false).length).toBeLessThan(IDS.length);
  });
  it('pinned fights run every day', () => {
    for (let d = 0; d < 2 * ROTATION_SLOTS; d++) for (const p of PINNED) expect(fightsFor(IDS, 20_000 + d, false)).toContain(p);
  });
  it('the union over ROTATION_SLOTS consecutive days covers every fight', () => {
    for (const start of [0, 20_445, 20_446, 20_447]) {
      const seen = new Set<string>();
      for (let d = 0; d < ROTATION_SLOTS; d++) fightsFor(IDS, start + d, false).forEach((i) => seen.add(i));
      expect([...seen].sort()).toEqual([...IDS].sort());
    }
  });
  it('FULL runs all fights', () => {
    expect(fightsFor(IDS, 20_000, true)).toEqual(IDS);
  });
});
