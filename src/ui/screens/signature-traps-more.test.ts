import { describe, expect, it } from 'vitest';
import { SIGNATURE_TRAP_TEXT, TUSK_OWNER } from '@core/menu-index';
import { enabledSignatureHeroes, REAL_SIGNATURE_FLAGS, signatureTrapVariants } from './signature-traps';

describe('signature traps edges', () => {
  it('default flags are the real flags', () => {
    const real = enabledSignatureHeroes(REAL_SIGNATURE_FLAGS);
    expect(enabledSignatureHeroes()).toEqual(real);
    const on = Object.values(REAL_SIGNATURE_FLAGS).filter((v) => v === true).length;
    expect(real).toHaveLength(on);
  });

  it('an unknown id does not stop later known ids', () => {
    const known = Object.keys(SIGNATURE_TRAP_TEXT)[0] ?? '';
    expect(known).not.toBe('');
    expect(signatureTrapVariants(['nobody', known]).map((v) => v.heroId)).toEqual([known]);
  });

  it('no flags gives no heroes', () => {
    expect(enabledSignatureHeroes({ tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false })).toEqual([]);
  });

  it('the tusk owner keeps its name and its effect leads with the base trap text', () => {
    const v = signatureTrapVariants([TUSK_OWNER]);
    expect(v).toHaveLength(1);
    expect(v[0]?.heroId).toBe(TUSK_OWNER);
    expect(v[0]?.name).toBe(SIGNATURE_TRAP_TEXT[TUSK_OWNER]?.name);
    expect(v[0]?.effect.startsWith(SIGNATURE_TRAP_TEXT[TUSK_OWNER]?.effect ?? '\0')).toBe(true);
  });

  it('flags appear in fixed order regardless of key order', () => {
    const a = enabledSignatureHeroes({ urchin: true, tusks: true, leech: false, maw: false, lava: false, slime: false });
    expect(a).toHaveLength(2);
    expect(a[0]).toBe(TUSK_OWNER);
  });
});
