/**
 * Gem facts the Guide reads. src/ui may import only game/platform and platform is a leaf, so this is a data copy of the gem model in
 * game/app/gem-powerups.ts; src/game/app/gem-guide-info.test.ts pins the two together.
 */
export interface GuidePower { readonly id: string; readonly name: string; readonly blurb: string }

/** Power-up length in ticks (12 s at 50 Hz). */
export const GEM_BUFF_TICKS = 600;
/** The Guide shows its gem section only once gems are live; flip with the game's GEMS_ON. */
export const GEM_GUIDE_LIVE: boolean = true;

export const GEM_POWERUPS: Readonly<Record<string, readonly GuidePower[]>> = {
  fire: [
    { id: 'fire-homing', name: 'Homing shot', blurb: 'Your fire shot steers toward the foe.' },
    { id: 'fire-double', name: 'Double missile', blurb: 'Your shot is 70 percent bigger and stronger.' },
    { id: 'fire-giant', name: 'Giant', blurb: 'You hit 70 percent harder and grow up to 50 percent bigger.' },
  ],
  water: [
    { id: 'water-shards', name: 'Splitting shards', blurb: 'Your shot splits into three shards where it ends.' },
    { id: 'water-tidal', name: 'Tidal slow', blurb: "Your hits halve the foe's speed for 2 s." },
    { id: 'water-bubble', name: 'Bubble guard', blurb: 'A bubble absorbs one hit.' },
  ],
  earth: [
    { id: 'earth-boulder', name: 'Rolling boulder', blurb: 'Your shot rolls through the foe.' },
    { id: 'earth-skin', name: 'Stone skin', blurb: 'You take 20 percent less damage.' },
    { id: 'earth-quake', name: 'Quake step', blurb: 'Ending a dash near the foe shakes and staggers it.' },
  ],
  air: [
    { id: 'air-gust', name: 'Pulling gust', blurb: 'Your hits pull the foe toward you.' },
    { id: 'air-tailwind', name: 'Tailwind', blurb: 'You move 15 percent faster.' },
    { id: 'air-slipstream', name: 'Slipstream', blurb: 'Abilities recover 50 percent faster.' },
  ],
};
