import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Static check (no execution): relative imports of the tools/sim probe scripts must resolve to a file. */
const simDir = resolve(import.meta.dirname, '../../tools/sim');
const PREFIXES = [
  'stun-lock',
  'footsie-probe',
  'wall-pin-probe',
  'hazard-dodge-probe',
  'move-probe',
  'stalemate-probe',
  'boss-probe',
  'ai-duel',
];
const EXTS = ['', '.ts', '.mts', '.js', '/index.ts', '/index.js'];
const SPEC = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]*)['"]/g;

const isFile = (p: string): boolean => existsSync(p) && statSync(p).isFile();

const probes = readdirSync(simDir).filter(
  (f) => /\.(ts|mts|js|mjs)$/.test(f) && PREFIXES.some((p) => f.startsWith(p)),
);

describe('tools/sim probe imports', () => {
  it('finds every probe', () => {
    for (const p of PREFIXES) expect(probes.some((f) => f.startsWith(p)), p).toBe(true);
  });

  for (const file of probes) {
    it(`${file}: relative imports resolve`, () => {
      const path = resolve(simDir, file);
      const src = readFileSync(path, 'utf8');
      const missing: string[] = [];
      for (const m of src.matchAll(SPEC)) {
        const base = resolve(dirname(path), m[1] ?? '');
        const bare = base.replace(/\.(js|mjs)$/, '');
        const hit = [base, bare].some((b) => EXTS.some((e) => isFile(b + e)));
        if (!hit) missing.push(m[1] ?? '');
      }
      expect(missing).toEqual([]);
    });
  }
});
