import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

/** Concrete, checkable claims of ADR-0020 (portrait rigs, smooth bake, skinning). */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const has = (p: string): boolean => existsSync(resolve(root, p));
const adr = read('docs/adr/0020-portrait-rigs.md');

describe('ADR-0020 portrait rigs', () => {
  it('names files that exist', () => {
    for (const p of [
      'src/game/views/hero-scale.ts',
      'tools/assets/bake-rig.ts',
      'tools/assets/portrait-rig/prep.py',
      'tools/assets/portrait-rig/gen-specs.py',
      'tools/assets/portrait-rig/compare-shots.py',
      'tools/assets/portrait-rig/requirements.txt',
      'tests/repo/portrait-rig.test.ts',
      'tests/e2e/hero-portrait-shot.spec.ts',
      'tests/repo/bake-rig-core.test.ts',
      'tests/repo/bake-rig-smooth.test.ts',
    ]) {
      expect(adr, p).toContain(p.split('/').pop() ?? p);
      expect(has(p), p).toBe(true);
    }
    expect(has('tools/assets/portrait-rig/prep.lock.json')).toBe(true);
    expect(has('src/game/fx/hero-grade.ts')).toBe(true);
  });
  it('hero-scale exports the box helpers', () => {
    const s = read('src/game/views/hero-scale.ts');
    for (const fn of ['setFrameBox', 'fitToBox', 'drawnBox']) expect(s, fn).toMatch(new RegExp(`export function ${fn}\\(`));
    expect(adr).toContain('`setFrameBox`, `fitToBox`, `drawnBox`');
  });
  it('skips the grade for the heroes listed in the ADR', () => {
    const g = read('src/game/fx/hero-grade.ts');
    expect(g).toMatch(/const PAINTED_HEROES: ReadonlySet<string>/);
    for (const h of ['pax', 'sindarosa', 'curomo', 'rokcore', 'lavax', 'ishimi', 'morblass', 'echo', 'wispera', 'cyclonius']) {
      expect(g, h).toContain(`'${h}',`);
    }
  });
  it('pins the python requirements and the pnpm scripts', () => {
    const req = read('tools/assets/portrait-rig/requirements.txt');
    expect(req).toMatch(/^numpy==/m);
    expect(req).toMatch(/^Pillow==/m);
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts['assets:sheets']).toBe('tsx tools/assets/pack-sheets.ts');
    expect(scripts['assets:bake']).toBeDefined();
  });
  it('has a REDRAWN guard for Wispera and a spec per pilot hero', () => {
    expect(read('tools/assets/build-assets.ts')).toMatch(/export const REDRAWN: ReadonlyMap<string, string>/);
    expect(has('tools/assets/wispera-art')).toBe(true);
    for (const h of ['pax', 'sindarosa', 'curomo']) expect(has(`tools/assets/portrait-rig/spec/${h}.json`), h).toBe(true);
  });
  it('drift: bake-rig.ts cites the portrait opt-ins as ADR-0033, while this ADR is 0020', () => {
    expect(read('tools/assets/bake-rig.ts')).toContain('(ADR-0033)');
    expect(adr).toMatch(/^# ADR-0020:/);
  });
});
