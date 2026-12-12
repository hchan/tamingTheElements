import { SIGNATURE_TRAP_TEXT } from '@core/index';
import { describe, expect, it } from 'vitest';
import { GNARLROOT_ENABLED, GNARL_OWNER, SHELL_OWNER, STONE_SHELL_ENABLED } from '../../src/core/data/arcade-traps';
import { GNARLROOT_VIEW_ENABLED, GNARL_VIEW_OWNER, HUSK_OWNER, STONE_HUSK_VIEW_ENABLED } from '../../src/game/platform/signature-view-flags';
import { signatureTrapName } from '../../src/game/hud/kit-names';
import { enabledSignatureHeroes, REAL_SIGNATURE_FLAGS, signatureTrapVariants } from '../../src/ui/screens/signature-traps';

describe('signature view flag mirror', () => {
  it('equals the core flags and owner ids', () => {
    expect(STONE_HUSK_VIEW_ENABLED).toBe(STONE_SHELL_ENABLED);
    expect(GNARLROOT_VIEW_ENABLED).toBe(GNARLROOT_ENABLED);
    expect(HUSK_OWNER).toBe(SHELL_OWNER);
    expect(GNARL_VIEW_OWNER).toBe(GNARL_OWNER);
  });
  it('flags on name both traps in the label and list both owners in Help', () => {
    const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };
    expect(signatureTrapName('rokcore', { ...off, shell: true })).toBe(SIGNATURE_TRAP_TEXT.rokcore?.name);
    expect(signatureTrapName('treenoc', { ...off, gnarl: true })).toBe(SIGNATURE_TRAP_TEXT.treenoc?.name);
    const on = { ...REAL_SIGNATURE_FLAGS, shell: true, gnarl: true };
    expect(enabledSignatureHeroes(on)).toEqual(expect.arrayContaining(['rokcore', 'treenoc']));
    expect(signatureTrapVariants(enabledSignatureHeroes(on)).map((v) => v.name)).toEqual(expect.arrayContaining([SIGNATURE_TRAP_TEXT.rokcore?.name, SIGNATURE_TRAP_TEXT.treenoc?.name]));
  });
});
