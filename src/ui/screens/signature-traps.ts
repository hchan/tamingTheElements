import {
  ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, DEVIL_OWNER, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED,
  FLUTTER_OWNER, GNARL_OWNER, GNARLROOT_ENABLED, GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, RESONANCE_CHIME_ENABLED,
  RIME_URCHIN_ENABLED, SHELL_OWNER, SIGNATURE_TRAP_TEXT, SLIME_OWNER, STONE_SHELL_ENABLED, TUSK_OWNER, URCHIN_OWNER,
  MOTE_SWARM_OWNER, MOTE_SWARM_SHOWN,
} from '@core/menu-index';

/** Narrow module (no sim barrel) so the eager hero panel can read signature traps without pulling the Guide's sim imports. */
export interface SignatureTrapVariant {
  readonly heroId: string;
  readonly name: string;
  readonly effect: string;
}

/** Which signature-trap flags are on (same shape as the HUD's flag object; src/ui may not import the HUD kit names). */
export interface SignatureFlags { readonly tusks: boolean; readonly leech: boolean; readonly maw: boolean; readonly lava: boolean; readonly slime: boolean; readonly urchin: boolean; readonly chime?: boolean; readonly devil?: boolean; readonly flutter?: boolean; readonly shell?: boolean; readonly gnarl?: boolean; readonly motes?: boolean }
export const REAL_SIGNATURE_FLAGS: SignatureFlags = { tusks: GRAVE_TUSKS_ENABLED, leech: BRINE_LEECH_ENABLED, maw: ASH_MAW_ENABLED, lava: LAVA_CRACK_ENABLED, slime: BLOAT_SLIME_ENABLED, urchin: RIME_URCHIN_ENABLED, chime: RESONANCE_CHIME_ENABLED, devil: DUST_DEVIL_ENABLED, flutter: EMBER_FLUTTER_ENABLED, shell: STONE_SHELL_ENABLED, gnarl: GNARLROOT_ENABLED, motes: MOTE_SWARM_SHOWN };

/** Owner hero ids whose signature-trap flag is on. */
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
  if (flags.shell === true) out.push(SHELL_OWNER);
  if (flags.gnarl === true) out.push(GNARL_OWNER);
  if (flags.motes === true) out.push(MOTE_SWARM_OWNER);
  return out;
}

/**
 * One counterplay sentence per hero, appended to the Guide effect line. Each is backed by sim code or a sim test (trap-leech, trap-maw,
 * trap-lava, trap-slime, trap-chime, trap-devil, trap-shell, applyArcadeHit guard); Dash, Cleanse and water claims the sim does not back are left out.
 */
export const SIGNATURE_TRAP_COUNTERPLAY: Readonly<Record<string, string>> = {
  curomo: 'Guard stops it latching on; Dash, Cleanse or landing a hit breaks a latch.',
  sindarosa: 'Cleanse frees the root.',
  lavax: 'Guard softens the blast and stops the drip while held. Or step out of the pool.',
  ishimi: 'Cleanse clears the slow.',
  pax: 'Guard cuts the hit to chip damage.',
  echo: 'The first ring hurts too: leave before the second chime or Guard it.',
  morblass: 'Guard stops the stun.',
  cyclonius: 'A melee hit for 10 breaks it.',
  rokcore: 'Only shots can break it: 40 damage.',
};

/**
 * Signature slot-3 traps for the heroes whose flags are on (`enabled` = hero ids). Nothing enabled gives an empty list, so the Trap card
 * stays as it is until a flag is turned on; unknown ids are skipped. Order follows `enabled`, without repeats.
 */
export function signatureTrapVariants(enabled: readonly string[]): readonly SignatureTrapVariant[] {
  const out: SignatureTrapVariant[] = [];
  for (const heroId of new Set(enabled)) {
    const t = Object.hasOwn(SIGNATURE_TRAP_TEXT, heroId) ? SIGNATURE_TRAP_TEXT[heroId] : undefined;
    if (t === undefined) continue;
    const c = Object.hasOwn(SIGNATURE_TRAP_COUNTERPLAY, heroId) ? SIGNATURE_TRAP_COUNTERPLAY[heroId] : undefined;
    out.push({ heroId, name: t.name, effect: c === undefined ? t.effect : `${t.effect} ${c}` });
  }
  return out;
}

