import {
  ALL_ABILITIES, ABILITY_NAMES, ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED, GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER,
  RESONANCE_CHIME_ENABLED, RIME_URCHIN_ENABLED, SIGNATURE_TRAP_TEXT, SLIME_OWNER, TRAP_DESCRIPTIONS, TRAP_NAMES, TUSK_OWNER, URCHIN_OWNER,
  CHIME_OWNER, DEVIL_OWNER, FLUTTER_OWNER, GNARL_OWNER, GNARLROOT_ENABLED, SHELL_OWNER, STONE_SHELL_ENABLED,
  MOTE_SWARM_OWNER, MOTE_SWARM_SHOWN,
} from '@core/index';
/**
 * Kit-specific words for the action bar (ideas/brainstorm/action-bar-rethink-hero-kits.md, presentation slice): each hero's two ability
 * boxes wear the ability's own name and the Trap box wears the trap its element really plants, instead of the generic Attack, Special
 * and Trap. Display only: the sim is untouched, and every name is one the Guide already shows (`ABILITY_NAMES`, `TRAP_NAMES`).
 */

/** Short forms for the label strip (a strip holds about nine letters at the 10 px floor); everything else uses the full name. */
const SHORT: Readonly<Record<string, string>> = {
  'circus-of-slime': 'Slime Ring',
  'strangling-branches': 'Branches',
  'translucent-flame': 'Flame',
  'entangling-vines': 'Vines',
  'shards-of-ice': 'Shards',
  'crimson-fire': 'Crimson',
  'steal-health': 'Steal',
  'ground-shock': 'Shock',
  'rock-armour': 'Armour',
  'rock-pellet': 'Pellet',
  'sonar-blast': 'Sonar',
  'slime-blast': 'Slime',
  'fire-dance': 'Dance',
  'fire-blast': 'Blast',
  'cinder-spray': 'Cinder',
  'boulder-roll': 'Boulder',
  'stinging-filament': 'Filament',
  'forge-gore': 'Gore',
  'molten-hide': 'Hide',
  'abyss-flash': 'Flash',
  'bristle-stomp': 'Stomp',
  'static-mote': 'Mote',
  'scorch-breath': 'Scorch',
  'tentacle-lash': 'Lash',
  'abyssal-pull': 'Pull',
  'talon-rake': 'Rake',
  'spore-burst': 'Spores',
  'mycelium-mend': 'Mend',
  'wyrm-coil': 'Coil',
};

const BY_SPRITE = new Map<string, string>(ALL_ABILITIES.map((d) => [d.sprite, d.id]));

/** The ability id behind a bar sprite key, or undefined (empty, unknown). */
export function abilityIdOfSprite(sprite: string): string | undefined {
  return sprite === '' ? undefined : BY_SPRITE.get(sprite);
}

/** The ability def behind a bar sprite key, or undefined. */
export function abilityDefOfSprite(sprite: string): (typeof ALL_ABILITIES)[number] | undefined {
  const id = abilityIdOfSprite(sprite);
  return id === undefined ? undefined : ALL_ABILITIES.find((d) => d.id === id);
}

/** Full player-facing ability name for a bar sprite ("Shards of Ice"), or undefined. */
export function abilityNameOfSprite(sprite: string): string | undefined {
  const id = abilityIdOfSprite(sprite);
  return id === undefined ? undefined : ABILITY_NAMES.get(id as never);
}

/** The compact name that fits a label strip ("Shards"), or undefined. */
export function abilityShortOfSprite(sprite: string): string | undefined {
  const id = abilityIdOfSprite(sprite);
  if (id === undefined) return undefined;
  return SHORT[id] ?? abilityNameOfSprite(sprite);
}

/** The trap a hero of element `kind` plants (1 fire, 2 water, 3 earth, 4 air: the `TrapKind` order): its name, else 'Trap'. */
export function trapNameOfElement(kind: number | undefined): string {
  const n = kind === undefined ? '' : (TRAP_NAMES[kind] ?? '');
  return n === '' ? 'Trap' : n;
}

/** The label-strip form of the trap name ("Bomb" for the Fire Bomb: "Fire Bomb 0/2" would shrink below the 10 px floor on a phone). */
export function trapShortOfElement(kind: number | undefined): string {
  const n = trapNameOfElement(kind);
  return n === 'Fire Bomb' ? 'Bomb' : n;
}

/** One-line effect of the trap a hero of element `kind` plants, else undefined. */
export function trapTextOfElement(kind: number | undefined): string | undefined {
  const t = kind === undefined ? '' : (TRAP_DESCRIPTIONS[kind] ?? '');
  return t === '' ? undefined : t;
}

/** Which signature-trap flags are on; `REAL_TRAP_FLAGS` mirrors the sim flags (seven are live: tusks, leech, maw, slime, urchin, flutter, devil; lava, chime, shell, gnarl are dark). */
export interface SignatureTrapFlags {
  readonly tusks: boolean; readonly leech: boolean; readonly maw: boolean; readonly lava: boolean; readonly slime: boolean; readonly urchin: boolean;
  /** Optional so callers that build the older six-flag object keep compiling; absent means off. */
  readonly chime?: boolean; readonly shell?: boolean; readonly devil?: boolean; readonly flutter?: boolean; readonly gnarl?: boolean;
  /** Wispera's Mote Swarm (the sim's minion flag). */
  readonly motes?: boolean;
}
export const REAL_TRAP_FLAGS: SignatureTrapFlags = {
  tusks: GRAVE_TUSKS_ENABLED, leech: BRINE_LEECH_ENABLED, maw: ASH_MAW_ENABLED, lava: LAVA_CRACK_ENABLED, slime: BLOAT_SLIME_ENABLED, urchin: RIME_URCHIN_ENABLED,
  chime: RESONANCE_CHIME_ENABLED, devil: DUST_DEVIL_ENABLED, flutter: EMBER_FLUTTER_ENABLED,
  shell: STONE_SHELL_ENABLED, gnarl: GNARLROOT_ENABLED, motes: MOTE_SWARM_SHOWN,
};

/** Owner hero id of each newer signature trap flag, read from core (one source with the sim). */
export const NEWER_TRAP_OWNERS = { chime: CHIME_OWNER, shell: SHELL_OWNER, devil: DEVIL_OWNER, flutter: FLUTTER_OWNER, gnarl: GNARL_OWNER } as const;

/** Player-facing words of a hero signature slot-3 trap when that hero flag is on, else undefined. */
export function signatureTrap(hero: string, flags: SignatureTrapFlags = REAL_TRAP_FLAGS): { readonly name: string; readonly effect: string } | undefined {
  const on = (flag: boolean | undefined, owner: string): boolean => flag === true && hero === owner;
  const text = (owner: string): { readonly name: string; readonly effect: string } | undefined => SIGNATURE_TRAP_TEXT[owner];
  if (on(flags.tusks, TUSK_OWNER) || on(flags.leech, LEECH_OWNER) || on(flags.maw, MAW_OWNER) || on(flags.lava, LAVA_OWNER) || on(flags.slime, SLIME_OWNER) || on(flags.urchin, URCHIN_OWNER)) return text(hero);
  if (on(flags.chime, CHIME_OWNER) || on(flags.shell, SHELL_OWNER) || on(flags.devil, DEVIL_OWNER) || on(flags.flutter, FLUTTER_OWNER) || on(flags.gnarl, GNARL_OWNER)) return text(hero);
  if (on(flags.motes, MOTE_SWARM_OWNER)) return text(hero);
  return undefined;
}

/** The name of `signatureTrap`, else undefined. */
export function signatureTrapName(hero: string, flags: SignatureTrapFlags = REAL_TRAP_FLAGS): string | undefined {
  return signatureTrap(hero, flags)?.name;
}
