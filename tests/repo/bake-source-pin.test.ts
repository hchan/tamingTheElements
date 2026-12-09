import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BAKE_VERSION } from '../../tools/assets/bake-rig-types';
import { bakerSourceFiles, bakerSourceHash, readPin } from '../../tools/assets/bake-source-hash';

const assets = resolve(dirname(fileURLToPath(import.meta.url)), '../../tools/assets');
const RECORD = 'pnpm exec tsx tools/assets/bake-source-hash.ts --record';

describe('baker source pin', () => {
  it('covers the baker modules', () => {
    expect(bakerSourceFiles()).toContain('bake-rig.ts');
    expect(bakerSourceFiles()).toContain('bake-rig-render.ts');
    expect(bakerSourceFiles()).toContain('../../src/game/assets/sheet-spec.ts');
    expect(bakerSourceFiles()).toContain('pack-sheets.ts');
  });

  it('hashes every module bake-rig*.ts imports at runtime (following one-hop re-exports)', () => {
    const hashed = new Set(bakerSourceFiles().map((f) => join(assets, f)));
    const specRe = /^\s*(?:import|export)\s+(type\s+)?([^;]*?)\s+from\s+'(\.{1,2}\/[^']+)'/gm;
    const resolveTs = (from: string, spec: string): string => `${resolve(dirname(from), spec)}.ts`;
    const missing: string[] = [];
    const own = bakerSourceFiles().filter((f) => /^bake-rig.*\.ts$/.test(f));
    expect(own.length).toBeGreaterThan(0);
    for (const f of own) {
      const file = join(assets, f);
      for (const m of readFileSync(file, 'utf8').matchAll(specRe)) {
        const names = m[2] ?? '';
        const typeOnly = m[1] !== undefined || (/^\{[^}]*\}$/.test(names.trim()) && names.replace(/[{}]/g, '').split(',').every((n) => n.trim() === '' || n.trim().startsWith('type ')));
        if (typeOnly) continue;
        const target = resolveTs(file, m[3] ?? '');
        if (!hashed.has(target)) missing.push(`${f} -> ${m[3] ?? ''}`);
        const text = readFileSync(target, 'utf8');
        for (const r of text.matchAll(/^\s*export\s+[^;]*?\s+from\s+'(\.{1,2}\/[^']+)'/gm)) {
          if (!hashed.has(resolveTs(target, r[1] ?? ''))) missing.push(`${m[3] ?? ''} re-exports ${r[1] ?? ''}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('baker code changed only together with a BAKE_VERSION bump (or a deliberate re-record)', () => {
    const pin = readPin();
    if (bakerSourceHash() === pin.sourceHash && pin.bakeVersion === BAKE_VERSION) return;
    const msg =
      pin.bakeVersion === BAKE_VERSION
        ? `Baker source changed but BAKE_VERSION is still ${String(BAKE_VERSION)}: stale bakes would pass \`assets:bake --check\`. Bump BAKE_VERSION in tools/assets/bake-rig-types.ts, re-bake (pnpm assets:bake), then run \`${RECORD}\`. If the change cannot alter pixels, just run \`${RECORD}\`.`
        : `BAKE_VERSION is ${String(BAKE_VERSION)} but the pin records ${String(pin.bakeVersion)}: run \`${RECORD}\` after re-baking.`;
    expect.fail(msg);
  });
});
