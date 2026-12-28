import { describe, expect, it } from 'vitest';
import { DEVIL_OWNER, GNARL_OWNER, SHELL_OWNER, SIGNATURE_TRAP_TEXT } from '@core/menu-index';
import { enabledSignatureHeroes, SIGNATURE_TRAP_COUNTERPLAY, signatureTrapVariants } from './signature-traps';

const BANNED = /classic|arcade|ruleset|capture/i;
const ALL_FLAGS = { tusks: true, leech: true, maw: true, lava: true, slime: true, urchin: true, chime: true, devil: true, flutter: true };

describe('signature traps', () => {
  const heroes = enabledSignatureHeroes(ALL_FLAGS);
  const variants = signatureTrapVariants(heroes);

  it('shell and gnarl on name Stone Shell and Gnarlroot from the core owners', () => {
    const on = { ...ALL_FLAGS, shell: true, gnarl: true };
    expect(enabledSignatureHeroes(on)).toEqual(expect.arrayContaining([SHELL_OWNER, GNARL_OWNER]));
    expect(signatureTrapVariants(enabledSignatureHeroes(on)).map((v) => v.name)).toEqual(expect.arrayContaining([SIGNATURE_TRAP_TEXT[SHELL_OWNER]?.name, SIGNATURE_TRAP_TEXT[GNARL_OWNER]?.name]));
  });

  it('dust devil and stone shell carry the sim-backed break numbers, gnarlroot has no counterplay line', () => {
    expect(SIGNATURE_TRAP_COUNTERPLAY[DEVIL_OWNER]).toBe('A melee hit for 10 breaks it.');
    expect(SIGNATURE_TRAP_COUNTERPLAY[SHELL_OWNER]).toBe('Only shots can break it: 40 damage.');
    expect(SIGNATURE_TRAP_COUNTERPLAY[GNARL_OWNER]).toBeUndefined();
    const on = signatureTrapVariants(enabledSignatureHeroes({ ...ALL_FLAGS, shell: true, gnarl: true }));
    expect(on.find((v) => v.heroId === DEVIL_OWNER)?.effect).toMatch(/ A melee hit for 10 breaks it\.$/);
    expect(on.find((v) => v.heroId === SHELL_OWNER)?.effect).toMatch(/ Only shots can break it: 40 damage\.$/);
  });

  it('every enabled hero has a variant with a non-empty name and effect', () => {
    expect(heroes).toHaveLength(9);
    expect(variants.map((v) => v.heroId)).toEqual(heroes);
    for (const v of variants) {
      expect(v.name.trim()).not.toBe('');
      expect(v.effect.trim()).not.toBe('');
    }
  });

  it('uses no banned player-facing words', () => {
    for (const v of variants) expect(`${v.name} ${v.effect}`).not.toMatch(BANNED);
    for (const t of Object.values(SIGNATURE_TRAP_TEXT)) expect(JSON.stringify(t)).not.toMatch(BANNED);
  });

  it('the seven counterplay heroes show a counterplay word in their effect', () => {
    for (const id of ['curomo', 'sindarosa', 'lavax', 'ishimi', 'pax', 'echo', 'morblass']) {
      const v = variants.find((x) => x.heroId === id);
      expect(v?.effect, id).toMatch(/Guard|Dash|Cleanse|leave|water|fire/i);
      expect(v?.effect, id).toContain(SIGNATURE_TRAP_COUNTERPLAY[id] ?? 'missing');
    }
  });

  it('nothing enabled gives nothing, and unknown ids and repeats are skipped', () => {
    expect(signatureTrapVariants([])).toEqual([]);
    expect(signatureTrapVariants(['nobody'])).toEqual([]);
    expect(signatureTrapVariants([heroes[0] ?? '', heroes[0] ?? '']).length).toBe(1);
  });
});
