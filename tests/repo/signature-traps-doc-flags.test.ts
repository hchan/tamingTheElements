import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const doc = readFileSync(join(ROOT, 'docs/design/signature-traps.md'), 'utf8');
const data = readFileSync(join(ROOT, 'src/core/data/arcade-traps.ts'), 'utf8');

/** The twelve signature traps (first twelve table rows) with a flag in arcade-traps.ts: doc name -> flag. */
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
};

function flag(name: string): boolean {
  const m = new RegExp(`^export const ${name} = (true|false);`, 'm').exec(data);
  if (!m) throw new Error(`flag ${name} not found in arcade-traps.ts`);
  return m[1] === 'true';
}

describe('signature-traps.md status line matches the *_ENABLED flags', () => {
  const status = /^Status: (.*)$/m.exec(doc)?.[1] ?? '';
  const named = (/\(([^)]*)\)/.exec(status)?.[1] ?? '').split(',').map((s) => s.trim());
  const live = Object.entries(TRAPS)
    .filter(([, f]) => flag(f))
    .map(([n]) => n);

  it('says eleven of twelve are live', () => {
    expect(status).toContain('eleven of twelve are live');
  });

  it('has eleven live flags', () => {
    expect(live).toHaveLength(11);
  });

  it('names exactly the traps whose flag is true', () => {
    expect([...named].sort()).toEqual([...live].sort());
  });

  it('names the flagless trap, and every doc trap is flagged or named flagless', () => {
    const sentence = /Not yet flagged \(no \*_ENABLED flag\): ([^.]*)\./.exec(doc)?.[1] ?? '';
    const flagless = sentence.split(',').map((x) => x.trim());
    expect(flagless).toEqual(['Mote Swarm']);
    const rows = [...doc.matchAll(/^\| \w+ \| \w+ \| ([^|]+?) \| (?:trap|minion) \|/gm)].map((m) => m[1] ?? '');
    const firstTwelve = rows.slice(0, 12).map((n) => (n === 'Ember Moth' ? 'Ember Flutter' : n));
    for (const n of firstTwelve) {
      const alias = n === 'Magma Vent' ? 'Lava Crack' : n === 'Stone Husk' ? 'Stone Shell' : n;
      expect(alias in TRAPS || flagless.includes(alias), alias).toBe(true);
    }
    for (const n of Object.keys(TRAPS)) expect(flagless).not.toContain(n);
    for (const f of Object.values(TRAPS)) expect(() => flag(f)).not.toThrow();
  });
});
