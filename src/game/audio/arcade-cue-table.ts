import { NOISE } from './white-noise';
import { FIZZLE, PICKUP } from './gem-cues';
import { URCHIN_ARM_CUE, URCHIN_SHATTER_CUE } from './rime-urchin-cue';
import { MAW_BITE, MAW_PLANT } from './ash-maw-cue';

/** Pure data of the Arcade audio layers, split from arcade-cues.ts (WP split-arcade-cues); that module re-exports it. */

/** One layer: wave, start and end frequency (Hz, exponential sweep), length (ms), gain (0..1), delay (ms, default 0). */
export type Layer = readonly [wave: number, f0: number, f1: number, ms: number, gain: number, delay?: number];

/** Every cue as layers, all short (at most 0.7 s with delays). */
export const CUES = {
  /** The hit thump (light to heavy) and the super-strength impact. */
  thump: [[0, 120, 45, 90, 1], [NOISE, 2600, 600, 40, 0.4], [1, 300, 120, 45, 0.3]],
  impact: [[0, 90, 30, 170, 1], [NOISE, 900, 200, 120, 0.5]],
  /** The combo tick, pitched up per hit. */
  combo: [[1, 660, 660, 45, 0.25]],
  guard: [[1, 200, 90, 60, 0.5], [NOISE, 500, 300, 40, 0.2]],
  parry: [[0, 1568, 1568, 260, 0.35], [0, 2349, 2349, 180, 0.15]],
  crack: [[NOISE, 3200, 700, 160, 0.6], [2, 110, 40, 140, 0.25]],
  dash: [[NOISE, 500, 2500, 150, 0.35]],
  dodge: [[0, 1200, 2400, 140, 0.2]],
  clang: [[2, 523, 510, 200, 0.15], [2, 784, 770, 170, 0.1], [NOISE, 2500, 1500, 60, 0.3]],
  /** The super cut-in: a low boom, a rising sweep and a noise crack (0.42 s). */
  super: [[0, 160, 40, 420, 0.7], [3, 110, 880, 380, 0.22], [NOISE, 2000, 200, 300, 0.35]],
  /** Snag (FUN-DESIGN 2.20): the rope whip and its snap. */
  snag: [[NOISE, 1800, 400, 110, 0.35], [1, 330, 165, 90, 0.2, 60]],
  /** Traps (WP 39): the plant thunk, the arming click and the trigger pop. */
  trapSet: [[0, 180, 90, 90, 0.4]],
  trapArm: [[1, 1320, 1320, 40, 0.15]],
  trapPop: [[NOISE, 1400, 250, 180, 0.5], [0, 110, 40, 140, 0.5]],
  /** Brine Leech (BRINE_LEECH_ENABLED, replaces the Puddle's plant and latch cues): a wet noise slither sliding down, then a low sucking click as it latches (0.28 s). */
  brineLeech: [[NOISE, 900, 260, 170, 0.22], [3, 140, 70, 150, 0.16, 20], [0, 220, 90, 60, 0.35, 190]],
  /** A fire shot or blast putting out an enemy Puddle or Gust: a short hiss, not the blast pop. */
  trapDouse: [[NOISE, 3200, 900, 140, 0.25]],
  /** Grave Tusks (GRAVE_TUSKS_ENABLED, replaces Pax's Spike plant and trigger cues): a low earth crack, then a dry bone clack (0.5 s). */
  graveTusks: [[0, 110, 40, 260, 0.9], [NOISE, 500, 120, 200, 0.35, 10], [1, 900, 420, 70, 0.3, 300], [NOISE, 3200, 1500, 60, 0.3, 310]],
  /** Rime Urchin (RIME_URCHIN_ENABLED, Morblass's Spike): an icy spine click on arming, a frosty shatter on the trigger (rime-urchin-cue.ts). */
  urchinArm: URCHIN_ARM_CUE.layers,
  urchinShatter: URCHIN_SHATTER_CUE.layers,
  /** Ash Maw (ASH_MAW_ENABLED, Sindarosa's Spike): a muffled ash crunch on the plant, a jaw snap and ember hiss on the bite (ash-maw-cue.ts). */
  mawPlant: MAW_PLANT,
  mawBite: MAW_BITE,
  /** Elemental ability (FUN-DESIGN 2.24): a short rising chime as the hero calls on its element. */
  elemental: [[1, 440, 880, 160, 0.22], [0, 1320, 1760, 140, 0.12, 80]],
  /** Elemental ability by element (fire 1, water 2, earth 3, air 4): a roaring ember rush, a falling drop, a low stone knock, a bright gust. `elemental` is the fallback. */
  elemFire: [[NOISE, 500, 2200, 220, 0.3], [3, 220, 440, 200, 0.12, 40]],
  elemWater: [[0, 1100, 520, 180, 0.22], [0, 880, 440, 200, 0.16, 90]],
  elemEarth: [[0, 110, 55, 220, 0.5], [2, 82, 55, 160, 0.14, 30]],
  elemAir: [[NOISE, 1200, 3400, 200, 0.28], [1, 880, 1320, 140, 0.12, 60]],
  /** Stage hazard (systems/arcade/hazard.ts): a low rising rumble on its warning, a dull crash when it strikes. */
  hazardWarn: [[3, 55, 82, 380, 0.14], [NOISE, 200, 500, 360, 0.12]],
  hazardStrike: [[NOISE, 900, 150, 260, 0.4], [0, 70, 35, 220, 0.45]],
  /** Crowd control (events 79-81): a dizzy wobble, an icy glint, a low thud, a muffled gulp, a shatter and a short tink for a resisted one. */
  ccDaze: [[1, 880, 440, 260, 0.2], [1, 660, 330, 260, 0.15, 90]],
  ccIce: [[NOISE, 4000, 1500, 120, 0.3], [0, 1760, 1320, 200, 0.15, 30]],
  ccDown: [[0, 100, 40, 200, 0.7], [NOISE, 700, 150, 110, 0.35]],
  ccSilence: [[2, 300, 100, 180, 0.18], [NOISE, 900, 200, 150, 0.15]],
  ccShatter: [[NOISE, 5000, 1200, 160, 0.4], [2, 1568, 900, 120, 0.12]],
  ccResist: [[0, 1200, 1200, 50, 0.15], [0, 900, 900, 60, 0.12, 60]],
  /** Element gems (gem-cues.ts): a pickup chime and a fizzle per stage element. */
  gemPickFire: PICKUP.fire.layers,
  gemPickWater: PICKUP.water.layers,
  gemPickEarth: PICKUP.earth.layers,
  gemPickAir: PICKUP.air.layers,
  gemFizzFire: FIZZLE.fire.layers,
  gemFizzWater: FIZZLE.water.layers,
  gemFizzEarth: FIZZLE.earth.layers,
  gemFizzAir: FIZZLE.air.layers,
  /** Heal (view-detected hp gain, see fx/heal-fx.ts): a soft rising two-note chime, quieter than `ready`. */
  heal: [[0, 784, 784, 140, 0.14], [0, 1175, 1175, 200, 0.1, 80]],
  /** Resonance Chime moving into stage 2 (the ripple before ring 2): a short soft rising shimmer, two detuned sines, the second a little lower. */
  chimeRipple: [[0, 520, 780, 220, 0.1], [0, 494, 740, 260, 0.07, 70]],
  /** Low-life heartbeat: a soft double thud (lub-dub) while the player's hero is in the red. */
  heartbeat: [[0, 70, 45, 110, 0.55], [0, 62, 40, 130, 0.4, 150]],
  /** Reload chime (ideas/done/archon-turn-sound-chimes): the player's elemental ability is ready again; two soft high notes. */
  ready: [[0, 1568, 1568, 120, 0.12], [0, 2093, 2093, 170, 0.09, 70]],
  /** An ability slot is ready again (ReadyChimeThrottle): one soft low-key tick, quieter than the elemental `ready`; pitched by team. */
  readyAbility: [[0, 988, 988, 90, 0.07], [0, 1319, 1319, 120, 0.05, 55]],
  /** A refused action (a swap while stunned or cooling down): two short low buzzes, never a stinger. */
  denied: [[2, 150, 120, 70, 0.3], [2, 150, 120, 70, 0.3, 100]],
  sun: [[1, 523, 523, 140, 0.2], [1, 659, 659, 140, 0.2, 90], [1, 784, 784, 220, 0.2, 180]],
  rain: [[0, 1397, 1046, 90, 0.2], [0, 1175, 880, 90, 0.2, 110], [0, 988, 698, 140, 0.2, 220]],
  sand: [[NOISE, 300, 1200, 420, 0.3], [1, 147, 147, 300, 0.15]],
  gale: [[NOISE, 800, 3000, 300, 0.3], [NOISE, 3000, 900, 300, 0.25, 250]],
  eclipse: [[3, 98, 92, 500, 0.15], [3, 147, 139, 500, 0.12]],
  round: [[1, 262, 262, 200, 0.3], [1, 392, 392, 260, 0.3, 160]],
  /** The sudden-death round's start: a low, falling two-note warning (plays instead of `round`). */
  sudden: [[3, 196, 185, 220, 0.25], [3, 147, 110, 360, 0.25, 160], [NOISE, 400, 120, 300, 0.2, 160]],
  fight: [[2, 440, 880, 140, 0.18], [NOISE, 1500, 600, 120, 0.35]],
  ko: [[0, 80, 28, 500, 1], [NOISE, 1800, 120, 380, 0.5]],
  roundEnd: [[1, 392, 392, 320, 0.2], [1, 494, 494, 320, 0.16], [1, 587, 587, 320, 0.16]],
  /** The round result: a rising major triad with a bright top for a win, a falling minor one with a low rumble for a loss (a draw plays `roundEnd`). */
  youWin: [[1, 392, 392, 140, 0.22], [1, 494, 494, 140, 0.22, 110], [1, 587, 587, 140, 0.22, 220], [1, 784, 784, 300, 0.22, 330]],
  youLose: [[3, 294, 277, 200, 0.16], [3, 233, 220, 220, 0.16, 150], [3, 175, 131, 360, 0.18, 300], [0, 70, 40, 300, 0.3, 300]],
  /** Rising arpeggio; a loss or draw plays it lower (the sound map's victory or death sample plays too). */
  match: [[1, 523, 523, 120, 0.22], [1, 659, 659, 120, 0.22, 110], [1, 784, 784, 120, 0.22, 220], [1, 1046, 1046, 360, 0.22, 330]],
} as const satisfies Record<string, readonly Layer[]>;
export type CueName = keyof typeof CUES;
