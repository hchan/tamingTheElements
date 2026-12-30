/**
 * Daily challenge pick: the hero, foe and stage for a UTC date, drawn from `dailyChallenge(date).seed`. Pure integer code, not
 * wired to any menu yet. Known limit: the pick indexes into the live roster (`ARCADE_RACES`), so releasing a hero changes the
 * picks of later days (and of past dates when re-derived).
 */
import { ARCADE_RACES, STAGE_CHOICES, type ArcadePick } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';

/** The UTC date `YYYY-MM-DD` of a millisecond timestamp (same derivation as `online-ladder.ts`). */
export function todayUtc(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** The first millisecond for which `todayUtc` no longer says `dateUtc`: when the next day's pick starts. */
export function nextDailyStartMs(dateUtc: string): number {
  return Date.parse(`${dateUtc}T00:00:00Z`) + 86_400_000;
}

/** The hero, foe (never the same race) and stage for a UTC date; throws on a malformed date, as `dailyChallenge` does. */
export function dailyPick(dateUtc: string): ArcadePick {
  const { seed } = dailyChallenge(dateUtc);
  const n = ARCADE_RACES.length;
  const pi = seed % n;
  const ei = (pi + 1 + (Math.floor(seed / n) % (n - 1))) % n;
  const player = ARCADE_RACES[pi];
  const enemy = ARCADE_RACES[ei];
  const stage = STAGE_CHOICES[(seed >>> 24) & 3];
  if (player === undefined || enemy === undefined || stage === undefined) throw new Error('dailyPick: empty roster');
  return { player, enemy, level: 'normal', stage };
}
