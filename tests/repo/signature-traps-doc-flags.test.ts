import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const doc = readFileSync(join(ROOT, 'docs/design/signature-traps.md'), 'utf8');
const data = ['arcade-traps', 'arcade-minions'].map((f) => readFileSync(join(ROOT, `src/core/data/${f}.ts`), 'utf8')).join('\n');

/** The twelve signature traps (first twelve table rows) with their flag (arcade-traps.ts, or arcade-minions.ts for Mote Swarm): doc name -> flag. */
const TRAPS: Record<string, string> = {
  Gnarlroot: 'GNARLROOT_ENABLED',
  'Ember Flutter': 'EMBER_FLUTTER_ENABLED',
  'Bloat Slime': 'BLOAT_SLIME_ENABLED',
  'Grave Tusks': 'GRAVE_TUSKS_ENABLED',
  'Ashen Maw': 'ASH_MAW_ENABLED',
  'Rime Urchin': 'RIME_URCHIN_ENABLED',
  'Brine Leech': 'BRINE_LEECH_ENABLED',
  'Lava Crack': 'LAVA_CRACK_ENABLED',
  'Resonance Chime': 'RESONANCE_CHIME_ENABLED',
  'Stone Shell': 'STONE_SHELL_ENABLED',
  'Dust Devil': 'DUST_DEVIL_ENABLED',
  'Mote Swarm': 'MINIONS_ENABLED',
};

function flag(name: string): boolean {
  const m = new RegExp(`^export const ${name} = (true|false);`, 'm').exec(data);
  if (!m) throw new Error(`flag ${name} not found in arcade-traps.ts or arcade-minions.ts`);
  return m[1] === 'true';
}

describe('signature-traps.md status line matches the *_ENABLED flags', () => {
  const status = /^Status: (.*)$/m.exec(doc)?.[1] ?? '';
  const named = (/\(([^)]*)\)/.exec(status)?.[1] ?? '').split(',').map((s) => s.trim());
  const live = Object.entries(TRAPS)
    .filter(([, f]) => flag(f))
    .map(([n]) => n);

  it('says all twelve are live', () => {
    expect(status).toContain('all twelve are live');
  });

  it('has twelve live flags', () => {
    expect(live).toHaveLength(12);
  });

  it('names exactly the traps whose flag is true', () => {
    expect([...named].sort()).toEqual([...live].sort());
  });

  it('every doc trap has a flag and none is called unflagged or dark', () => {
    expect(doc).not.toContain('Not yet flagged');
    expect(status).not.toContain('dark');
    const rows = [...doc.matchAll(/^\| \w+ \| \w+ \| ([^|]+?) \| (?:trap|minion) \|/gm)].map((m) => m[1] ?? '');
    const alias: Record<string, string> = { 'Ember Moth': 'Ember Flutter', 'Magma Vent': 'Lava Crack', 'Stone Husk': 'Stone Shell' };
    expect(rows.length).toBeGreaterThanOrEqual(12);
    for (const n of rows.slice(0, 12)) expect((alias[n] ?? n) in TRAPS, n).toBe(true);
  });
});
