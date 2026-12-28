import { DEFAULT_SIM_FLAGS, SIM_VERSION, createMatch } from '@core/index';
import {
  BLEED_ENABLED, FREEZE_STUN_TICKS, HIT_STUN_OVERRIDE, HOT_ENABLED, HOT_PARTNER_ENABLED, MELEE_HOT_ENABLED, OT_HEAL_INSTANT_PM,
  OT_SPECS, OT_VENOM_HEAL_PM, OtKind, PARTNER_MEND_PM, STATIC_ENABLED, WOUND_PULSE_TICKS, arcadeHitAmount, cooldownTicksFor,
  riderTable,
} from '@core/lazy-index';
import { ALL_ABILITIES, TICK_MS, type AbilityDef, type AbilityDefB, type CharacterId } from '@core/menu-index';
import type { AbilityFacts, HeroFacts } from './hero-info';

/**
 * A move's real numbers, read from the sim the way a match reads them, so the hero panel cannot drift from the HUD:
 * the hero's size and race numbers, the match cooldowns and the riders a landed hit leaves. Loaded with the panel only.
 */

type Def = AbilityDef | AbilityDefB;

const seconds = (ticks: number): string => `${String(Math.round((ticks * TICK_MS) / 10) / 100)} s`;
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Fireball leaves the hand at this share of its data damage and grows in flight (sim/systems/projectile.ts). */
const FIREBALL_START = 0.25;

const RIDERS = riderTable(BLEED_ENABLED, STATIC_ENABLED, HOT_ENABLED, MELEE_HOT_ENABLED);

/** The whole of one over-time: its pulses added up, and how long they take. */
function overTime(kind: number): { total: number; time: string } {
  const spec = OT_SPECS[kind];
  if (!spec) return { total: 0, time: seconds(0) };
  return { total: Math.floor(spec.durationTicks / spec.periodTicks) * spec.amount, time: seconds(spec.durationTicks) };
}

/** What a partner picked over the attacker gets from a whole mending: each pulse is scaled, then cut to a whole number. */
function partnerShare(kind: number): number {
  const spec = OT_SPECS[kind];
  return spec ? Math.floor(spec.durationTicks / spec.periodTicks) * Math.trunc((spec.amount * PARTNER_MEND_PM) / 1000) : 0;
}

function riderLine(kind: number): string {
  const { total, time } = overTime(kind);
  const n = String(total);
  switch (kind) {
    case OtKind.burning:
      return `A hit also burns: ${n} more damage over ${time}.`;
    case OtKind.venom:
      return `A hit also poisons: ${n} more damage over ${time}, and the foe's healing drops by ${String((1000 - OT_VENOM_HEAL_PM) / 10)}%.`;
    case OtKind.bleed:
      return `A hit also causes bleeding: ${n} more damage over ${time}.`;
    case OtKind.static:
      return `A hit also shocks: ${n} more damage a moment later.`;
    default: {
      const self = `A hit also heals you ${n} health over ${time}.`;
      return HOT_PARTNER_ENABLED ? `${self} A partner who is hurt more gets ${String(partnerShare(kind))} instead.` : self;
    }
  }
}

/** A wound is the move's own extra damage: it is not an over-time status, does not stack and Cleanse does not end it. */
function woundLines(def: Def): string[] {
  const x = def as Partial<AbilityDefB>;
  const ticks = x.woundTicks ?? 0;
  const total = Math.floor(ticks / WOUND_PULSE_TICKS) * (x.woundDamage ?? 0);
  return total > 0 ? [`A hit also wounds: ${String(total)} more damage over ${seconds(ticks)}.`] : [];
}

/** The one long stun not already said by the move's own line: Ice Blast's (Tornado says it in its lead). */
function stunLines(def: Def): string[] {
  const ticks = String(def.id) === 'ice-blast' ? (HIT_STUN_OVERRIDE['ice-blast'] ?? 0) : 0;
  return ticks > 0 ? [`It also stuns for ${seconds(ticks)}.`] : [];
}

/**
 * The speed and move facts of `id`, from a tick-0 world with the hero on both sides (so no element matchup counts) and
 * the day phase left out: the panel gives the plain numbers, not those of the hour seed 1 happens to open in.
 */
export function heroFacts(id: CharacterId): HeroFacts {
  const hero = { character: id, xp: 0 };
  const { state: s } = createMatch({
    simVersion: SIM_VERSION,
    seed: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    chapter: 1,
    difficulty: 1,
    p1: [hero],
    p2: [hero],
  });
  const ability = (def: Def): AbilityFacts => {
    const index = ALL_ABILITIES.findIndex((d) => d.id === def.id);
    const hit = (base: number): number => Math.round(arcadeHitAmount(s, 0, 1, base, index, false, 1000, 1000, false));
    const base = 'damage' in def ? (def.damage ?? 0) : 0;
    const damage = base > 0 ? hit(base) : undefined;
    let lead: string | undefined;
    switch (String(def.id)) {
      case 'tornado':
        lead = `No damage. Stuns the foe it hits for ${seconds(FREEZE_STUN_TICKS)}`;
        break;
      case 'fireball':
        lead = `A shot that grows as it flies: about ${String(hit(base * FIREBALL_START))} damage up close, more the farther it goes`;
        break;
      case 'hurricane':
        lead = `A storm that moves with you for ${seconds((def.durationMs ?? 0) / TICK_MS)}. It hits for ${String(damage)}, then half as much each time`;
        break;
      case 'skitter':
        lead = 'A quick hop backward';
        break;
      case 'molten-hide': {
        const x = def as AbilityDefB;
        lead = `Powers you up, ${String(x.damageDecreasePercentage)}% less damage taken, lasts ${seconds((def.durationMs ?? 0) / TICK_MS)}. Each melee strike a foe lands on you costs them ${String(x.thornsDamage)} health`;
        break;
      }
      default:
        if (def.kind === 'heal') {
          const heal = def.heal ?? 0;
          const now = Math.trunc((heal * (s.healMult[0] ?? 1) * OT_HEAL_INSTANT_PM) / 1000);
          const later = overTime(OtKind.mending);
          lead = `Heals ${String(now)} health at once, then ${String(later.total)} more over ${later.time}. A heavy hit stops the rest`;
        }
    }
    return {
      ...(damage === undefined ? {} : { damage }),
      ...(lead === undefined ? {} : { lead }),
      cooldownSecs: Math.round(cooldownTicksFor(def, true) * TICK_MS / 10) / 100,
      extra: [...stunLines(def), ...woundLines(def), ...RIDERS.filter(([d]) => d === index).map(([, kind]) => riderLine(kind))],
    };
  };
  return { speed: round1(s.speed[0] ?? 0), ability };
}
