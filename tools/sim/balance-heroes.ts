// `balance.ts --heroes`: the argument and the report of a run that plays only the fights of some heroes. See docs/BALANCE.md.
import type { BalanceReport, ReportParams } from './balance';
import type { TournamentSummary } from './run-match';

export interface HeroesReport extends BalanceReport {
  /** The listed heroes; `winRates` holds their rows only, and `stalemates` and `timeouts` count the fights played. */
  readonly heroes: readonly string[];
  /** Matches of the same run without `--heroes`. */
  readonly fullMatches: number;
}

/** `--heroes a,b` (may be repeated): the named heroes without repeats, each one in the run's roster. */
export function parseHeroes(raw: readonly string[], races: readonly string[]): string[] {
  const names = raw.flatMap((r) => r.split(',')).map((n) => n.trim());
  for (const name of names) {
    if (!races.includes(name)) throw new Error(`--heroes: unknown hero "${name}" (this run plays: ${races.join(', ')})`);
  }
  return [...new Set(names)];
}

/** The rows of the listed heroes only, sorted by race id. */
export function pickHeroes(winRates: Readonly<Record<string, number>>, heroes: readonly string[]): Record<string, number> {
  return Object.fromEntries(Object.entries(winRates).filter(([race]) => heroes.includes(race)).sort(([a], [b]) => a.localeCompare(b)));
}

/** `params` stay those of the full run (the kept fights are its fights); `heroes` marks the report as partial. */
export function heroesReport(
  t: Pick<TournamentSummary, 'ranking' | 'matches' | 'pairs'>,
  params: ReportParams,
  heroes: readonly string[],
  fullMatches: number,
): HeroesReport {
  return {
    params,
    heroes,
    matches: t.matches,
    fullMatches,
    stalemates: t.pairs.reduce((n, p) => n + p.endReasons.stalemate, 0),
    timeouts: t.pairs.reduce((n, p) => n + p.endReasons.timeout, 0),
    winRates: pickHeroes(Object.fromEntries(t.ranking.map((r) => [r.race, r.winRate])), heroes),
  };
}

export function heroesNote(r: HeroesReport): string {
  return `--heroes ${r.heroes.join(',')}: played ${String(r.matches)} of ${String(r.fullMatches)} matches. Only the listed heroes are shown (as in a full run; in a team run, of the team each one leads). The other heroes are not checked.`;
}
