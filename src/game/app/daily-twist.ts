/**
 * Daily Challenge twist: one of a few fixed tweaks of the day's fight, chosen from the date. Pure integer code (no Date, no
 * Math.random). Only existing launch inputs are tweaked (AI level, handicap), so there is no sim change. Every twist stays
 * winnable: a harder foe comes with a player edge, and an enemy edge comes with an easy foe.
 */
import type { ArcadeAiLevel, ArcadeHandicap } from './arcade-pick';
import { dailyChallenge, fnv1a } from './daily-challenge';

export interface DailyTwist {
  readonly id: string;
  /** The one-line label shown on the Daily card. */
  readonly label: string;
  readonly level: ArcadeAiLevel;
  readonly handicap: ArcadeHandicap;
}

export const DAILY_TWISTS: readonly DailyTwist[] = [
  { id: 'tougher-foe', label: 'Twist: tougher foe', level: 'hard', handicap: 'even' },
  { id: 'gentle-foe', label: 'Twist: gentle foe', level: 'easy', handicap: 'even' },
  { id: 'underdog', label: 'Twist: foe has the edge, but is easy', level: 'easy', handicap: 'enemy-up' },
  { id: 'big-edge', label: 'Twist: you have the edge, foe is tough', level: 'hard', handicap: 'player-up' },
  { id: 'fair-fight', label: 'Twist: fair fight', level: 'normal', handicap: 'even' },
];

/** The twist of a UTC date `YYYY-MM-DD`; identical on every machine. Throws on a malformed date. */
export function dailyTwist(dateUtc: string): DailyTwist {
  dailyChallenge(dateUtc); // validates the date
  const t = DAILY_TWISTS[fnv1a(`twist:${dateUtc}`) % DAILY_TWISTS.length];
  if (t === undefined) throw new Error('dailyTwist: no twists');
  return t;
}
