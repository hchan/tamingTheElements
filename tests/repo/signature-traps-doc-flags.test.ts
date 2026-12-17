import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const doc = readFileSync(join(ROOT, 'docs/design/signature-traps.md'), 'utf8');
const data = readFileSync(join(ROOT, 'src/core/data/arcade-traps.ts'), 'utf8');

/** The signature traps with a flag in arcade-traps.ts: doc name -> flag. */
const TRAPS: Record<string, string> = {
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

  it('says six of twelve are live', () => {
    expect(status).toContain('six of twelve are live');
  });

  it('has six live flags', () => {
    expect(live).toHaveLength(6);
  });

  it('names exactly the traps whose flag is true', () => {
    expect([...named].sort()).toEqual([...live].sort());
  });
});
