import {
  ALL_ABILITIES,
  BEATS,
  METER_BAR,
  TAG_COOLDOWN_TICKS,
  TRAP_COOLDOWN_TICKS,
  TRAP_KIND_COOLDOWNS,
  MINION_HERO_ROWS,
  MINION_ROWS,
  TRAP_DESCRIPTIONS,
  TRAP_NAMES,
  WEATHER_ELEMENTS,
  WEATHER_TICKS,
  DEFAULT_SIM_FLAGS,
  ASSIST_COOLDOWN_TICKS,
  ASSIST_ENABLED,
  DELAYED_HYPER_COST,
  DELAYED_HYPER_ENABLED,
  DELAYED_HYPER_WINDOW_TICKS,
  MAGIC_ENABLED,
  MAGIC_SPELLS,
  MagicSpell,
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
import { REAL_SIGNATURE_FLAGS, enabledSignatureHeroes, signatureTrapVariants, type SignatureFlags, type SignatureTrapVariant } from './signature-traps';
export { enabledSignatureHeroes, signatureTrapVariants, type SignatureFlags, type SignatureTrapVariant };
import { GEM_BUFF_TICKS, GEM_POWERUPS } from '../../game/platform/gem-guide-info';
import { STAGE_ELEMENT_LIST } from '../../game/platform/splash-art';
import { COMMON_EFFECT, elementalEffect, secs } from '../../game/platform/ability-text';
import type { Bindings, GameAction } from '../../game/platform/input/bindings';
import { actionKeyLabel, codeLabel } from '../../game/platform/input/bindings';
import { ASSIST_EXTRA_DAMAGE_PCT, CLEANSE_COOLDOWN, ROOT_BLOCKS, SNAG_ENDS, elementalShown } from '../../game/platform/cleanse-info';
import { assistKeyFree, orbsText } from './help-controls';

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

/** Element of `TrapKind` 1..4. */
const TRAP_ELEMENTS: readonly Element[] = STAGE_ELEMENT_LIST;

/** The name the action bar's box wears first (`actionKeyLabel`: 3 for Trap, not Z), then any other bound keys; `unbound` for none. */
export function keyOf(b: Bindings, a: GameAction): string {
  const first = actionKeyLabel(b, a);
  if (first === undefined) return 'unbound';
  return [first, ...b[a].map(codeLabel).filter((k) => k !== first)].join(' / ');
}

/**
 * The Trap wait on the Help card, e.g. "10 to 16 s": a hero with a trap of their own (`own`, ids) waits as long as that trap asks, every
 * other hero the common wait, so the card (which speaks for all heroes) shows the shortest and the longest.
 */
function trapWaitText(own: readonly string[]): string {
  const ticks = [
    TRAP_COOLDOWN_TICKS,
    ...TRAP_KIND_COOLDOWNS.filter((k) => own.includes(k.owner)).map((k) => k.ticks),
    ...own.flatMap((hero) => MINION_ROWS[MINION_HERO_ROWS[hero] ?? 0]?.cooldown || []),
  ];
  const [min, max] = [Math.min(...ticks), Math.max(...ticks)];
  return min === max ? secs(min) : `${secs(min).replace(' s', '')} to ${secs(max)}`;
}

/** Abilities every fighter has, with numbers read from the data tables. */
export function commonAbilities(
  b: Bindings,
  flags: SignatureFlags = REAL_SIGNATURE_FLAGS,
  delayedHyper: boolean = DELAYED_HYPER_ENABLED,
  assist: boolean = ASSIST_ENABLED,
  assistKey: string = assistKeyFree(b) ? `${codeLabel('KeyG')} / right stick flick` : 'right stick flick (gamepad)',
  magic: boolean = MAGIC_ENABLED,
): readonly AbilityCard[] {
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
    ...(delayedHyper ? [delayedHyperCard(b, assist)] : []),
    ...(assist ? [assistCard(assistKey)] : []),
    {
      id: 'trap',
      name: 'Trap',
      key: keyOf(b, 'trap'),
      cooldown: trapWaitText(enabledSignatureHeroes(flags)),
      effect: COMMON_EFFECT.trap,
      icon: 'trap',
      variants: [...trapVariants(), ...signatureTrapVariants(enabledSignatureHeroes(flags))],
    },
    {
      id: 'cleanse',
      name: 'Cleanse',
      key: keyOf(b, 'cleanse'),
      cooldown: secs(magic ? MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks : CLEANSE_COOLDOWN),
      effect: magic ? `${COMMON_EFFECT.cleanse} ${costLine(MagicSpell.Cleanse)}` : COMMON_EFFECT.cleanse,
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

/** The price sentence a card gains while magic is on. */
const costLine = (spell: MagicSpell): string => `Costs ${orbsText(spell)} of magic.`;

/** The spell each element's ability casts while magic is on (core `elementalSpell`; water's is Freeze, not its Cleanse). */
const ELEMENT_SPELL: Readonly<Partial<Record<Element, MagicSpell>>> = {
  fire: MagicSpell.Ember,
  water: MagicSpell.Freeze,
  earth: MagicSpell.Stoneskin,
  air: MagicSpell.Gale,
};

/** The delayed hyper card (listed only while `DELAYED_HYPER_ENABLED`): numbers from the data file, plain words only. */
function delayedHyperCard(b: Bindings, assist: boolean): AbilityCard {
  return {
    id: 'delayed-hyper',
    name: 'Delayed Hyper',
    key: keyOf(b, 'super'),
    cooldown: `${String(DELAYED_HYPER_COST / METER_BAR)} meter bar per link`,
    effect: `While your Super is running, press Super again within ${secs(DELAYED_HYPER_WINDOW_TICKS)} and the next hero on your team tags in and casts theirs. It cuts the first Super short.${assist ? ' A hero on screen as an assist cannot chain it.' : ''}`,
    icon: 'super',
  };
}

/** The Assist card (listed only while `ASSIST_ENABLED`): the key label is passed in (src/ui cannot import src/game/input). */
function assistCard(key: string): AbilityCard {
  return {
    id: 'assist',
    name: 'Assist',
    key,
    cooldown: `${secs(ASSIST_COOLDOWN_TICKS)} shared by the team`,
    effect: `In a team fight against the computer, call your partner in for one quick move, then they step off again. While out they take ${String(ASSIST_EXTRA_DAMAGE_PCT)}% more damage, one hit sends them off and you cannot Tag.`,
    icon: 'tag',
  };
}

/** Element kinds in ELEMENTAL_* tables: 1 fire, 2 water, 3 earth, 4 air. */
const ELEMENTAL_KIND: Readonly<Partial<Record<Element, number>>> = { fire: 1, water: 2, earth: 3, air: 4 };

/** The one elemental ability per element, from the Arcade tables (void heroes have none). */
export function elementalAbilities(b: Bindings, magic: boolean = MAGIC_ENABLED): readonly (AbilityCard & { readonly element: Element })[] {
  return WHEEL_ORDER.map((element) => {
    const kind = ELEMENTAL_KIND[element] ?? 0;
    const spell = magic ? ELEMENT_SPELL[element] : undefined;
    const effect = elementalEffect(element, magic);
    return {
      element,
      id: `elemental-${element}`,
      name: elementalShown(ELEMENTAL_NAMES[kind] ?? '', magic),
      key: keyOf(b, 'elemental'),
      // With magic on the spell's own lock replaces the element cooldown.
      cooldown: secs(spell === undefined ? (ELEMENTAL_COOLDOWN_TICKS[kind] ?? 0) : MAGIC_SPELLS[spell].lockTicks),
      effect: spell === undefined ? effect : `${effect} ${costLine(spell)}`,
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
const WEATHER_EXTRA: readonly string[] = ['Burns every Snag rope as it is called.', 'Puts out all burning as it is called.', 'Shots fly slower.', 'Hits knock fighters farther.', 'Only Void fighters are touched.'];

/** The day phase rule in one line; tests/repo/help-arena-hazards.test.ts pins its numbers to the sim's. */
export const SKY_LIGHT_LINE = 'The hour gives one element +10% damage, its opposite -5%.';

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

export interface StatusWordCard {
  /** The chip word shown under a hero's health bar (STATUS_WORD in game/hud/status-icons). */
  readonly word: string;
  readonly text: string;
  /** True for a status that hurts or holds the hero; false for one that helps. */
  readonly hostile: boolean;
}

/** Thorns come from one buff in the ability table; its card takes both numbers from there. */
const THORNS = ALL_ABILITIES.find((a) => a.id === 'molten-hide');

/** Chips only crowd control puts up (arcade/cc.ts), so no card exists for them while a match runs without it. */
const CC_CARDS: readonly StatusWordCard[] = [
  { word: 'DAZED', hostile: true, text: 'Stunned and unable to act. A hit after a moment breaks it.' },
  { word: 'ICED', hostile: true, text: 'Frozen solid and unable to act. A fire hit thaws it; any other hit shatters it for extra damage.' },
  { word: 'FROZEN', hostile: true, text: 'Held still. The next hit that lands breaks the freeze and hurts more.' },
  { word: 'DOWN', hostile: true, text: 'Knocked to the ground and unable to act until you get up.' },
  { word: 'SILENCED', hostile: true, text: 'No hero abilities, Element, Super or Weather until it wears off.' },
  { word: 'BLIND', hostile: true, text: 'Your aimed shot flies in a turned direction until it wears off.' },
];

/**
 * One plain sentence per chip word the Help page does not already explain (BURN, VENOM, BLEED, SHOCK and MEND live in its
 * lessons). Each line is backed by src/core: abilities-b/c numbers, debuffs.ts, status.ts and arcade/cc.ts.
 */
export function statusWordCards(magic: boolean = MAGIC_ENABLED, cc: boolean = DEFAULT_SIM_FLAGS.withCrowdControl): readonly StatusWordCard[] {
  // FREEZE is only ever put up by magic's Freeze: a Tornado roots nobody in a shipped match (systems/debuffs.ts).
  const freeze: readonly StatusWordCard[] = magic ? [{ word: 'FREEZE', hostile: true, text: `Rooted by a Freeze: ${ROOT_BLOCKS} until it wears off.` }] : [];
  return [
    { word: 'WOUND', hostile: true, text: 'A deep cut that hurts again and again for a short time. A new wound replaces the old one.' },
    ...freeze,
    { word: 'SLOW', hostile: true, text: 'Chilled by an Ice Blast: you walk slower until it wears off.' },
    { word: 'TIDE', hostile: true, text: 'Slowed by a tidal wave or a water gem. You walk slower until it wears off.' },
    ...(cc ? CC_CARDS : []),
    { word: 'ADREN', hostile: false, text: 'Adrenaline: you walk faster and take 25% less damage for a few seconds.' },
    { word: 'DANCE', hostile: false, text: 'Fire Dance: you walk faster for a few seconds.' },
    { word: 'STONE', hostile: false, text: 'Rock Armour: you take 75% less damage for a few seconds.' },
    { word: 'THORNS', hostile: false, text: `Molten Hide: you take ${String(THORNS?.damageDecreasePercentage)}% less damage, and each melee strike that lands on you costs the attacker ${String(THORNS?.thornsDamage)} health.` },
    { word: 'FADE', hostile: false, text: 'See-through: shots, most strikes and Supers pass through you.' },
    { word: 'SPEED', hostile: false, text: 'A Super boost: you walk faster for a few seconds.' },
    { word: 'ARMOR', hostile: false, text: 'A Super boost: you take 50% less damage for a few seconds.' },
    { word: 'SNAGGED', hostile: true, text: `Held in place by a rope: ${ROOT_BLOCKS} until it wears off. ${SNAG_ENDS} ends it early.` },
    { word: 'NO SNAG', hostile: false, text: magic ? 'Rope-proof and Freeze-proof for a short while after being snagged or hit by a Freeze.' : 'Rope-proof for a short while after being snagged, so you cannot be roped again yet.' },
    { word: 'MIRED', hostile: true, text: 'Caught in a trap puddle: you walk slower until it wears off.' },
    { word: 'GUARD', hostile: false, text: 'You are holding your guard up: hits are softened and a Snag rope is wasted. Supers and grabs still get through.' },
    { word: 'SAFE', hostile: false, text: 'Briefly untouchable: hits pass you by, though burn, venom, bleed and shock still tick.' },
  ];
}

/** Chip words left without a Guide card, each with the reason. Every other word is carded here or in the Help lessons. */
export const STATUS_WORD_SKIP: Readonly<Record<string, string>> = {
  STUN: 'explained by the Help "Repeat stuns" lesson',
  MORE: 'the overflow chip ("+N more"), not a status',
  FREEZE: 'only magic puts it up, and magic is off (carded when it is on)',
  DAZED: 'crowd control only, off in shipped matches (carded when it is on)',
  ICED: 'crowd control only, off in shipped matches (carded when it is on)',
  FROZEN: 'crowd control only, off in shipped matches (carded when it is on)',
  DOWN: 'crowd control only, off in shipped matches (carded when it is on)',
  SILENCED: 'crowd control only, off in shipped matches (carded when it is on)',
  BLIND: 'crowd control only, off in shipped matches (carded when it is on)',
};
