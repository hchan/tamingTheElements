import { describe, expect, it } from 'vitest';
import { CHIME_OWNER, DEVIL_OWNER, FLUTTER_OWNER, GNARL_OWNER, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, SHELL_OWNER, SIGNATURE_TRAP_TEXT, SLIME_OWNER, TUSK_OWNER, URCHIN_OWNER } from '@core/menu-index';
import { SIGNATURE_TRAP_COUNTERPLAY, enabledSignatureHeroes, signatureTrapVariants } from './signature-traps';

const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };

describe('signature traps audit', () => {
  it('maps each flag to exactly its own owner', () => {
    expect(enabledSignatureHeroes(off)).toEqual([]);
    expect(enabledSignatureHeroes({ ...off, tusks: true })).toEqual([TUSK_OWNER]);
    expect(enabledSignatureHeroes({ ...off, leech: true })).toEqual([LEECH_OWNER]);
    expect(enabledSignatureHeroes({ ...off, maw: true })).toEqual([MAW_OWNER]);
    expect(enabledSignatureHeroes({ ...off, lava: true })).toEqual([LAVA_OWNER]);
    expect(enabledSignatureHeroes({ ...off, slime: true })).toEqual([SLIME_OWNER]);
    expect(enabledSignatureHeroes({ ...off, urchin: true })).toEqual([URCHIN_OWNER]);
  });
  it('optional flags are opt-in and ordered after the base six', () => {
    expect(enabledSignatureHeroes({ ...off, chime: true })).toEqual([CHIME_OWNER]);
    expect(enabledSignatureHeroes({ ...off, devil: true })).toEqual([DEVIL_OWNER]);
    expect(enabledSignatureHeroes({ ...off, flutter: true })).toEqual([FLUTTER_OWNER]);
    expect(enabledSignatureHeroes({ ...off, shell: true })).toEqual([SHELL_OWNER]);
    expect(enabledSignatureHeroes({ ...off, gnarl: true })).toEqual([GNARL_OWNER]);
    expect(enabledSignatureHeroes({ tusks: true, leech: true, maw: true, lava: true, slime: true, urchin: true, chime: true, devil: true, flutter: true, shell: true, gnarl: true })).toEqual([
      TUSK_OWNER, LEECH_OWNER, MAW_OWNER, LAVA_OWNER, SLIME_OWNER, URCHIN_OWNER, CHIME_OWNER, DEVIL_OWNER, FLUTTER_OWNER, SHELL_OWNER, GNARL_OWNER,
    ]);
  });
  it('variants append counterplay, dedupe and skip unknown ids', () => {
    expect(signatureTrapVariants([])).toEqual([]);
    expect(signatureTrapVariants(['nobody', 'toString', '__proto__'])).toEqual([]);
    const withPlay = Object.keys(SIGNATURE_TRAP_COUNTERPLAY).find((id) => Object.hasOwn(SIGNATURE_TRAP_TEXT, id)) as string;
    const t = SIGNATURE_TRAP_TEXT[withPlay];
    const v = signatureTrapVariants([withPlay, 'nobody', withPlay]);
    expect(v).toEqual([{ heroId: withPlay, name: t?.name, effect: `${t?.effect ?? ""} ${SIGNATURE_TRAP_COUNTERPLAY[withPlay] ?? ""}` }]);
  });
  it('a trap without counterplay shows the raw effect; order follows input', () => {
    const plain = Object.keys(SIGNATURE_TRAP_TEXT).find((id) => !Object.hasOwn(SIGNATURE_TRAP_COUNTERPLAY, id));
    const keys = Object.keys(SIGNATURE_TRAP_COUNTERPLAY).filter((id) => Object.hasOwn(SIGNATURE_TRAP_TEXT, id));
    if (plain !== undefined) expect(signatureTrapVariants([plain])[0]?.effect).toBe(SIGNATURE_TRAP_TEXT[plain]?.effect);
    expect(signatureTrapVariants([...keys].reverse()).map((x) => x.heroId)).toEqual([...keys].reverse());
  });
});
