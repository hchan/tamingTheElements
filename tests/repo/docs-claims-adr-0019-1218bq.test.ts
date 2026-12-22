import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { BAKE_DIRS, BAKE_VERSION, LOCK_NAME, RIGS_DIR, sinQ16 } from '../../tools/assets/bake-rig';
import { repoRoot as root } from './helpers/repo-root';

const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/adr/0019-rig-and-bake.md');

describe('ADR-0019 cutout rigs baked offline', () => {
  it('names the baker, the scripts and the rig directory, all present', () => {
    expect(doc).toContain('tools/assets/bake-rig.ts');
    expect(existsSync(resolve(root, 'tools/assets/bake-rig.ts'))).toBe(true);
    expect(existsSync(resolve(root, 'tools/assets/png-lite.ts'))).toBe(true);
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts['assets:bake']).toBe('tsx tools/assets/bake-rig.ts');
    expect(scripts['assets:sheets']).toBe('tsx tools/assets/pack-sheets.ts');
    expect(RIGS_DIR).toBe('imgWorkArea/rigs');
    expect(existsSync(resolve(root, RIGS_DIR))).toBe(true);
  });

  it('bake.lock.json is the lock name and lives in the rigs dir', () => {
    expect(doc).toContain('bake.lock.json');
    expect(LOCK_NAME).toBe('bake.lock.json');
    expect(existsSync(resolve(root, RIGS_DIR, LOCK_NAME))).toBe(true);
  });

  it('W, SW and NW are never baked', () => {
    for (const d of ['W', 'SW', 'NW']) expect(BAKE_DIRS).not.toContain(d);
    expect(BAKE_DIRS).toHaveLength(5);
  });

  it('BAKE_VERSION is the integer version the doc says to bump', () => {
    expect(doc).toContain('BAKE_VERSION');
    expect(BAKE_VERSION).toBe(1);
  });

  it('the sine is integer-degree Q16 with exact anchors', () => {
    expect(sinQ16(0)).toBe(0);
    expect(sinQ16(90)).toBe(65536);
    expect(sinQ16(180)).toBe(0);
    expect(sinQ16(270)).toBe(-65536);
  });
});
