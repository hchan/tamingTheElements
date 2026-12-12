import {
  ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, DEVIL_OWNER, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED,
  FLUTTER_OWNER, GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, RESONANCE_CHIME_ENABLED,
  RIME_URCHIN_ENABLED, SIGNATURE_TRAP_TEXT, SLIME_OWNER, TUSK_OWNER, URCHIN_OWNER,
} from '@core/menu-index';

/** Narrow module (no sim barrel) so the eager hero panel can read signature traps without pulling the Guide's sim imports. */
export interface SignatureTrapVariant {
  readonly heroId: string;
  readonly name: string;
  readonly effect: string;
}

/** Which signature-trap flags are on (same shape as the HUD's flag object; src/ui may not import the HUD kit names). */
export interface SignatureFlags { readonly tusks: boolean; readonly leech: boolean; readonly maw: boolean; readonly lava: boolean; readonly slime: boolean; readonly urchin: boolean; readonly chime?: boolean; readonly devil?: boolean; readonly flutter?: boolean }
export const REAL_SIGNATURE_FLAGS: SignatureFlags = { tusks: GRAVE_TUSKS_ENABLED, leech: BRINE_LEECH_ENABLED, maw: ASH_MAW_ENABLED, lava: LAVA_CRACK_ENABLED, slime: BLOAT_SLIME_ENABLED, urchin: RIME_URCHIN_ENABLED, chime: RESONANCE_CHIME_ENABLED, devil: DUST_DEVIL_ENABLED, flutter: EMBER_FLUTTER_ENABLED };

/** Owner hero ids whose signature-trap flag is on. Shell and gnarl have no exported flags, so they are left out. */
export function enabledSignatureHeroes(flags: SignatureFlags = REAL_SIGNATURE_FLAGS): readonly string[] {
  const out: string[] = [];
  if (flags.tusks) out.push(TUSK_OWNER);
  if (flags.leech) out.push(LEECH_OWNER);
  if (flags.maw) out.push(MAW_OWNER);
  if (flags.lava) out.push(LAVA_OWNER);
  if (flags.slime) out.push(SLIME_OWNER);
  if (flags.urchin) out.push(URCHIN_OWNER);
  if (flags.chime === true) out.push(CHIME_OWNER);
  if (flags.devil === true) out.push(DEVIL_OWNER);
  if (flags.flutter === true) out.push(FLUTTER_OWNER);
  return out;
}

/**
 * Signature slot-3 traps for the heroes whose flags are on (`enabled` = hero ids). Nothing enabled gives an empty list, so the Trap card
 * stays as it is until a flag is turned on; unknown ids are skipped. Order follows `enabled`, without repeats.
 */
export function signatureTrapVariants(enabled: readonly string[]): readonly SignatureTrapVariant[] {
  const out: SignatureTrapVariant[] = [];
  for (const heroId of new Set(enabled)) {
    const t = Object.hasOwn(SIGNATURE_TRAP_TEXT, heroId) ? SIGNATURE_TRAP_TEXT[heroId] : undefined;
    if (t !== undefined) out.push({ heroId, name: t.name, effect: t.effect });
  }
  return out;
}

