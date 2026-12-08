import { GORE_POP, GORE_SPRITE, HIDE_POP, HIDE_SPRITE } from './brazgor-fx';
import { BITE_POP, BITE_SPRITE, SPRAY_POP, SPRAY_SPRITE } from './kindrel-fx';
import { HURL_FLIGHT, ROLL_FLIGHT } from './quarrak-hit-fx';
import { HURL_POP, HURL_SPRITE, ROLL_POP, ROLL_SPRITE } from './quarrak-fx';
import { BREATH_POP, BREATH_SPRITE, COIL_POP, COIL_SPRITE } from './ouroth-fx';
import { SKITTER_POP, SKITTER_SPRITE } from './zephra-fx';
import { MEND_POP, MEND_SPRITE, SPORE_SPRITE } from './umbrel-fx';
import { LURE_POP, LURE_SPRITE } from './glimmaw-fx';
import { BELL_POP, BELL_SPRITE, MOTE_SPRITE, PULL_POP, PULL_SPRITE } from './hyalia-zephra-abyssor-fx';
import { CRIMSON_SPRITE } from './crimson-fire-cue';
import { CHAOS_SPRITE } from './chaos-orb-cue';

/** Kinds of cast fx drawn by ability-aura-view (the cast kinds plus the follow-ups they spawn). */
export type CastFxKind = 'bite' | 'spray' | 'gore' | 'hide' | 'hurl' | 'roll' | 'hurlhit' | 'rollhit' | 'rollpath' | 'coil' | 'breath' | 'skitter' | 'spore' | 'mend' | 'lure' | 'bellp' | 'mote' | 'pull' | 'chaos' | 'crimson';

export interface CastFxEntry {
  readonly sprite: string;
  readonly kind: CastFxKind;
  /** Pop word ('' for none). */
  readonly word: string;
  /** Cooldown key base: the view keys `team + base * 2` (0/1 Heal, 2/3 Snag; bases are unique and even, next free is 38). */
  readonly base: number;
}

/** Per-slot cast table, read from the action-bar slot's readyTick (see ability-aura-view.ts). */
export const CAST_FX: readonly CastFxEntry[] = [
  // Kindrel (roster24): Ember Bite slashes and Cinder Spray rings.
  { sprite: BITE_SPRITE, kind: 'bite', word: BITE_POP, base: 4 },
  { sprite: SPRAY_SPRITE, kind: 'spray', word: SPRAY_POP, base: 6 },
  // Brazgor (roster24): Forge Gore blow and Molten Hide glow.
  { sprite: GORE_SPRITE, kind: 'gore', word: GORE_POP, base: 8 },
  { sprite: HIDE_SPRITE, kind: 'hide', word: HIDE_POP, base: 10 },
  // Quarrak (roster24): thrown rock and rolling boulder with dust (no word pop: the projectile is the cue).
  { sprite: HURL_SPRITE, kind: 'hurl', word: HURL_POP, base: 12 },
  { sprite: ROLL_SPRITE, kind: 'roll', word: ROLL_POP, base: 14 },
  // Ouroth (roster24): Wyrm Coil and Scorch Breath, drawn to the sim's melee hitbox.
  { sprite: COIL_SPRITE, kind: 'coil', word: COIL_POP, base: 18 },
  { sprite: BREATH_SPRITE, kind: 'breath', word: BREATH_POP, base: 20 },
  // Zephra (roster24): Skitter's hop streaks and landing puff.
  { sprite: SKITTER_SPRITE, kind: 'skitter', word: SKITTER_POP, base: 16 },
  // Umbrel (roster24): Spore Burst cloud over the projectile (no word) and Mycelium Mend threads.
  { sprite: SPORE_SPRITE, kind: 'spore', word: '', base: 22 },
  { sprite: MEND_SPRITE, kind: 'mend', word: MEND_POP, base: 24 },
  // Glimmaw (roster24): Lure Orb anglerfish lure.
  { sprite: LURE_SPRITE, kind: 'lure', word: LURE_POP, base: 26 },
  // Hyalia Bell Pulse, Zephra Static Mote (no word), Abyssor Abyssal Pull (hyalia-zephra-abyssor-fx.ts).
  { sprite: BELL_SPRITE, kind: 'bellp', word: BELL_POP, base: 28 },
  { sprite: MOTE_SPRITE, kind: 'mote', word: '', base: 30 },
  { sprite: PULL_SPRITE, kind: 'pull', word: PULL_POP, base: 32 },
  // Chaos Orb cast cue (chaos-orb-cue.ts): violet gather at the hand, no word.
  { sprite: CHAOS_SPRITE, kind: 'chaos', word: '', base: 34 },
  // Crimson Fire cast cue (crimson-fire-cue.ts): red wedge over the 80x40 hit box, no word.
  { sprite: CRIMSON_SPRITE, kind: 'crimson', word: '', base: 36 },
];

/** Kinds whose cast shows no word pop even if `word` is set (the projectile or cloud is the cue). */
const NO_POP: ReadonlySet<CastFxKind> = new Set<CastFxKind>(['bite', 'hurl', 'roll', 'spore', 'mote', 'chaos', 'crimson']);

/** Whether a cast of this kind spawns a word pop. */
export function castShowsPop(kind: CastFxKind): boolean {
  return !NO_POP.has(kind);
}

/** Follow-up fx a cast spawns: `delay` is view ticks after the cast (Quarrak's rock bursts where its flight ends). */
export function castFollowUps(kind: CastFxKind): readonly { kind: CastFxKind; delay: number }[] {
  if (kind === 'roll') return [{ kind: 'rollpath', delay: 0 }, { kind: 'rollhit', delay: ROLL_FLIGHT }];
  if (kind === 'hurl') return [{ kind: 'hurlhit', delay: HURL_FLIGHT }];
  return [];
}
