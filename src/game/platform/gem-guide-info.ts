/**
 * Gem facts the Guide reads. src/ui may import only game/platform and platform is a leaf, so this is a data copy of the gem model in
 * game/app/gem-powerups.ts; src/game/app/gem-guide-info.test.ts pins the two together.
 */
export interface GuidePower { readonly id: string; readonly name: string; readonly blurb: string }

/** Power-up length in ticks (12 s at 50 Hz). */
export const GEM_BUFF_TICKS = 600;
/** The Guide shows its gem section only once gems are live; flip with the game's GEMS_ON. */
export const GEM_GUIDE_LIVE: boolean = false;

export const GEM_POWERUPS: Readonly<Record<string, readonly GuidePower[]>> = {
  fire: [
    { id: 'fire-homing', name: 'Homing shot', blurb: 'Your fire shot steers toward the foe.' },
    { id: 'fire-double', name: 'Double missile', blurb: 'Your shot is twice as big and twice as strong.' },
    { id: 'fire-giant', name: 'Giant', blurb: 'You grow to twice the size and strength.' },
  ],
  water: [
    { id: 'water-shards', name: 'Splitting shards', blurb: 'Your ice shot splits into three shards.' },
    { id: 'water-tidal', name: 'Tidal slow', blurb: 'Your hits slow the foe harder.' },
    { id: 'water-bubble', name: 'Bubble guard', blurb: 'A bubble absorbs one hit.' },
  ],
  earth: [
    { id: 'earth-boulder', name: 'Rolling boulder', blurb: 'Your shot rolls through the foe.' },
    { id: 'earth-skin', name: 'Stone skin', blurb: 'You take 30 percent less damage.' },
    { id: 'earth-quake', name: 'Quake step', blurb: 'Landings and dashes shake and stagger the foe.' },
  ],
  air: [
    { id: 'air-gust', name: 'Pulling gust', blurb: 'Your shot pulls the foe toward you.' },
    { id: 'air-tailwind', name: 'Tailwind', blurb: 'You move 25 percent faster.' },
    { id: 'air-slipstream', name: 'Slipstream', blurb: 'Abilities recover 50 percent faster.' },
  ],
};
