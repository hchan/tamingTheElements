import {
  ASH_MAW_ENABLED,
  BEATS,
  BLOAT_SLIME_ENABLED,
  BRINE_LEECH_ENABLED,
  CHIME_OWNER,
  DEVIL_OWNER,
  DUST_DEVIL_ENABLED,
  EMBER_FLUTTER_ENABLED,
  FLUTTER_OWNER,
  GRAVE_TUSKS_ENABLED,
  LAVA_CRACK_ENABLED,
  LAVA_OWNER,
  LEECH_OWNER,
  MAW_OWNER,
  METER_BAR,
  RESONANCE_CHIME_ENABLED,
  RIME_URCHIN_ENABLED,
  SLIME_OWNER,
  TUSK_OWNER,
  URCHIN_OWNER,
  SIGNATURE_TRAP_TEXT,
  TAG_COOLDOWN_TICKS,
  TRAP_COOLDOWN_TICKS,
  TRAP_DESCRIPTIONS,
  TRAP_NAMES,
  WEATHER_ELEMENTS,
  WEATHER_TICKS,
  DEFAULT_SIM_FLAGS,
  computeDamage,
  type Element,
} from '@core/index';
import {
  CHARGE_COOLDOWN_TICKS,
  DASH_COOLDOWN_TICKS,
  ELEMENTAL_COOLDOWN_TICKS,
  ELEMENTAL_NAMES,
  SNAG_COOLDOWN_TICKS,
  SUPER_COST,
  WEATHER_COOLDOWN_TICKS,
  WEATHER_PM,
} from '@core/lazy-index';
import { GEM_BUFF_TICKS, GEM_POWERUPS } from '../../game/platform/gem-guide-info';
import { STAGE_ELEMENT_LIST } from '../../game/platform/splash-art';
import { COMMON_EFFECT, elementalEffect, secs } from '../../game/platform/ability-text';
import type { Bindings, GameAction } from '../../game/platform/input/bindings';
import { actionKeyLabel, codeLabel } from '../../game/platform/input/bindings';
import { CLEANSE_COOLDOWN } from '../../game/platform/cleanse-info';
import { elementalShown } from '../../game/platform/cleanse-info';

/** The four wheel elements, clockwise from the top (the order is only the layout; the arrows come from BEATS). */
export const WHEEL_ORDER: readonly Element[] = ['fire', 'air', 'earth', 'water'];

interface WheelArrow {
  readonly from: Element;
  readonly to: Element;
  /** Damage multiplier of `from` hitting `to`, from the sim's own damage function. */
  readonly mult: number;
  /** Damage multiplier of `to` hitting `from`. */
  readonly back: number;
}

/** Damage multiplier of an attacker element against a defender element, asked of the real damage rule (base 100). */
export function damageFactor(att: Element, def: Element): number {
  return computeDamage({ base: 100, attackerMult: 1, attEl: att, defEl: def, defReductionPct: 0 }) / 100;
}

/** One arrow per advantage in BEATS: `from` has advantage over `to`. */
export function wheelArrows(): readonly WheelArrow[] {
  const out: WheelArrow[] = [];
  for (const from of WHEEL_ORDER) {
    const to = BEATS[from];
    if (to !== undefined) out.push({ from, to, mult: damageFactor(from, to), back: damageFactor(to, from) });
  }
  return out;
}

/** "x1.25" style text, trimmed of trailing zeros. */
export function multText(m: number): string {
  return `x${String(Math.round(m * 100) / 100)}`;
}

export interface AbilityCard {
  readonly id: string;
  readonly name: string;
  /** Key label(s) for Player 1, from the live bindings. */
  readonly key: string;
  /** Cooldown in seconds, or a words-only note where there is none. */
  readonly cooldown: string;
  readonly effect: string;
  /** Icon key (see guide-icons). */
  readonly icon: string;
  /** Per-element variants of the ability (the Trap card lists what each element plants). */
  readonly variants?: readonly AbilityVariant[];
}

export interface AbilityVariant {
  /** Set for the element traps. */
  readonly element?: Element;
  /** Set for a hero's signature trap. */
  readonly heroId?: string;
  readonly name: string;
  readonly effect: string;
}

/** What each element plants with Trap, in element order (fire, water, earth, air: the `TrapKind` order), from the data tables. */
export function trapVariants(summons: boolean = DEFAULT_SIM_FLAGS.withSummons): readonly AbilityVariant[] {
  const out: AbilityVariant[] = [];
  TRAP_ELEMENTS.forEach((element, i) => {
    // With withSummons on, fire plants the Ember Moth (TrapKind 5) instead of the Fire Bomb.
    const kind = summons && element === 'fire' ? 5 : i + 1;
    out.push({ element, name: TRAP_NAMES[kind] ?? '', effect: TRAP_DESCRIPTIONS[kind] ?? '' });
  });
  return out;
}

export interface SignatureTrapVariant {
  readonly heroId: string;
  readonly name: string;
  readonly effect: string;
}

/** Which signature-trap flags are on (same shape as the HUD's flag object; src/ui may not import the HUD kit names). */
export interface SignatureFlags { readonly tusks: boolean; readonly leech: boolean; readonly maw: boolean; readonly lava: boolean; readonly slime: boolean; readonly urchin: boolean; readonly chime?: boolean; readonly devil?: boolean; readonly flutter?: boolean }
const REAL: SignatureFlags = { tusks: GRAVE_TUSKS_ENABLED, leech: BRINE_LEECH_ENABLED, maw: ASH_MAW_ENABLED, lava: LAVA_CRACK_ENABLED, slime: BLOAT_SLIME_ENABLED, urchin: RIME_URCHIN_ENABLED, chime: RESONANCE_CHIME_ENABLED, devil: DUST_DEVIL_ENABLED, flutter: EMBER_FLUTTER_ENABLED };

/** Owner hero ids whose signature-trap flag is on. Shell and gnarl have no exported flags, so they are left out. */
export function enabledSignatureHeroes(flags: SignatureFlags = REAL): readonly string[] {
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

/** Element of `TrapKind` 1..4. */
const TRAP_ELEMENTS: readonly Element[] = STAGE_ELEMENT_LIST;

/** The name the action bar's box wears first (`actionKeyLabel`: 3 for Trap, not Z), then any other bound keys; `unbound` for none. */
export function keyOf(b: Bindings, a: GameAction): string {
  const first = actionKeyLabel(b, a);
  if (first === undefined) return 'unbound';
  return [first, ...b[a].map(codeLabel).filter((k) => k !== first)].join(' / ');
}

/** Abilities every fighter has, with numbers read from the data tables. */
export function commonAbilities(b: Bindings, flags: SignatureFlags = REAL): readonly AbilityCard[] {
  return [
    {
      id: 'dash',
      name: 'Dash',
      key: keyOf(b, 'dash'),
      cooldown: secs(DASH_COOLDOWN_TICKS),
      effect: COMMON_EFFECT.dash,
      icon: 'dash',
    },
    {
      id: 'guard',
      name: 'Guard',
      key: `${keyOf(b, 'guard')} (hold)`,
      cooldown: 'None',
      effect: COMMON_EFFECT.guard,
      icon: 'guard',
    },
    {
      id: 'charge',
      name: 'Charge',
      key: keyOf(b, 'charge'),
      cooldown: secs(CHARGE_COOLDOWN_TICKS),
      effect: COMMON_EFFECT.charge,
      icon: 'charge',
    },
    {
      id: 'super',
      name: 'Super',
      key: keyOf(b, 'super'),
      cooldown: `${String(SUPER_COST / METER_BAR)} meter bar`,
      effect: COMMON_EFFECT.super,
      icon: 'super',
    },
    {
      id: 'trap',
      name: 'Trap',
      key: keyOf(b, 'trap'),
      cooldown: secs(TRAP_COOLDOWN_TICKS),
      effect: COMMON_EFFECT.trap,
      icon: 'trap',
      variants: [...trapVariants(), ...signatureTrapVariants(enabledSignatureHeroes(flags))],
    },
    {
      id: 'cleanse',
      name: 'Cleanse',
      key: keyOf(b, 'cleanse'),
      cooldown: secs(CLEANSE_COOLDOWN),
      effect: COMMON_EFFECT.cleanse,
      icon: 'cleanse',
    },
    {
      id: 'weather',
      name: 'Weather',
      key: keyOf(b, 'weather'),
      cooldown: `${secs(WEATHER_COOLDOWN_TICKS)} lockout`,
      effect: COMMON_EFFECT.weather,
      icon: 'weather',
    },
    {
      id: 'tag',
      name: 'Tag',
      key: `${keyOf(b, 'slot3')} / ${keyOf(b, 'slot4')}`,
      cooldown: secs(TAG_COOLDOWN_TICKS),
      effect: COMMON_EFFECT.tag,
      icon: 'tag',
    },
    {
      id: 'snag',
      name: 'Snag',
      key: keyOf(b, 'capture'),
      cooldown: secs(SNAG_COOLDOWN_TICKS),
      effect: COMMON_EFFECT.snag,
      icon: 'snag',
    },
  ];
}

/** Element kinds in ELEMENTAL_* tables: 1 fire, 2 water, 3 earth, 4 air. */
const ELEMENTAL_KIND: Readonly<Partial<Record<Element, number>>> = { fire: 1, water: 2, earth: 3, air: 4 };

/** The one elemental ability per element, from the Arcade tables (void heroes have none). */
export function elementalAbilities(b: Bindings): readonly (AbilityCard & { readonly element: Element })[] {
  return WHEEL_ORDER.map((element) => {
    const kind = ELEMENTAL_KIND[element] ?? 0;
    return {
      element,
      id: `elemental-${element}`,
      name: elementalShown(ELEMENTAL_NAMES[kind] ?? ''),
      key: keyOf(b, 'elemental'),
      cooldown: secs(ELEMENTAL_COOLDOWN_TICKS[kind] ?? 0),
      effect: elementalEffect(element),
      icon: `elemental-${element}`,
    };
  });
}

interface WeatherCard {
  readonly id: string;
  readonly name: string;
  readonly caster: Element;
  readonly counter: Element | null;
  readonly favourText: string;
  readonly counterText: string;
  readonly extra: string;
  readonly duration: string;
}

/** Weather names by `Weather` kind - 1 (sun, rain, sandstorm, gale, eclipse), index-matched to WEATHER_ELEMENTS. */
const WEATHER_NAMES: readonly string[] = ['Sun', 'Rain', 'Sandstorm', 'Gale', 'Eclipse'];
const WEATHER_EXTRA: readonly string[] = ['Burns every Snag rope.', '', 'Shots fly slower.', 'Hits knock fighters farther.', 'Only Void fighters are touched.'];

/** One card per weather, favoured and countered elements and multipliers from WEATHER_ELEMENTS and WEATHER_PM. */
export function weatherCards(): readonly WeatherCard[] {
  const up = WEATHER_PM / 1000;
  return WEATHER_ELEMENTS.map(([caster, counter], i) => ({
    id: (WEATHER_NAMES[i] ?? '').toLowerCase(),
    name: WEATHER_NAMES[i] ?? '',
    caster,
    counter,
    favourText: `${caster} fighters deal ${multText(up)} damage`,
    counterText: counter === null ? 'Nobody else is changed' : `${counter} fighters deal ${multText(1 / up)} damage`,
    extra: WEATHER_EXTRA[i] ?? '',
    duration: secs(WEATHER_TICKS),
  }));
}

interface GemCard {
  readonly element: Element;
  readonly powers: readonly { readonly id: string; readonly name: string; readonly blurb: string }[];
}

/** Guide text for the element gems (slice G5): one card per gem element, its three power-ups from GEM_POWERUPS. */
export function gemCards(): readonly GemCard[] {
  return WHEEL_ORDER.flatMap((element) => {
    const powers = GEM_POWERUPS[element];
    return powers === undefined ? [] : [{ element, powers: [...powers] }];
  });
}

/** The lead line of the Guide's gem section: the rule the AI walk and the pickup share. */
export const GEM_GUIDE_INTRO = `Three gems appear each round. Only a fighter of the stage's element can take one. A gem gives a power-up for ${secs(GEM_BUFF_TICKS)}, and a team never gets the same power-up twice in a match.`;
