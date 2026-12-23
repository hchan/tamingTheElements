import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';
import { ROTATING, pickFor, runsOn } from '../e2e/arcade-charge-pick';

const spec = readFileSync(resolve(repoRoot, 'tests/e2e/arcade-charge.spec.ts'), 'utf8');

describe('arcade-charge UTC-day rotation', () => {
  it('the spec gates each rotating case on rotating() and keeps the main test ungated', () => {
    for (const id of ROTATING) expect(spec, id).toContain(`rotating('${id}')`);
    expect(spec.match(/rotating\('/g)?.length).toBe(ROTATING.length);
    expect(spec.match(/^test\(/gm)?.length).toBe(1);
  });
  it('one rotating case per day, deterministic', () => {
    for (const d of [0, 20_445, 20_446, 20_447]) {
      expect(pickFor(d)).toBe(pickFor(d));
      expect(ROTATING.filter((id) => runsOn(id, d, false))).toEqual([pickFor(d)]);
    }
  });
  it('every rotating case runs within ROTATING.length consecutive days', () => {
    for (const start of [0, 20_445, 20_446, 20_447]) {
      const seen = new Set<string>();
      for (let d = 0; d < ROTATING.length; d++) seen.add(pickFor(start + d));
      expect([...seen].sort()).toEqual([...ROTATING].sort());
    }
  });
  it('FULL runs all', () => {
    expect(ROTATING.filter((id) => runsOn(id, 20_000, true))).toEqual([...ROTATING]);
  });
});
