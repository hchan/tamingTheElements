import { arcadeResultsView, raceLabel } from '@ui/screens/arcade-versus';
import type { CharacterId } from '@core/index';
import type { ArcadePick } from './arcade-pick';
import type { ArcadeHero, ArcadeResult } from './arcade-setup';
import { downloadReplay } from './download';
import { showGaveUp } from './gave-up-note';
import { CUTIN_HEROES } from '../fx/cutin-gate';

/** The Versus results block (match-end view, summary text, result art), split from `arcade-versus.ts`. */
export const LEVEL_LABELS: Readonly<Record<ArcadePick['level'], string>> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const LOCAL_HEADINGS: Readonly<Record<ArcadeResult['outcome'], string>> = { win: 'Player 1 wins!', lose: 'Player 2 wins!', draw: 'Draw' };
const OUTCOME_HEADINGS: Readonly<Record<ArcadeResult['outcome'], string>> = { win: 'Victory!', lose: 'Defeat', draw: 'Draw' };

/** "Sindarosa (fire) 45% left, Pax (earth) knocked out": one team's heroes at the end of a 2v2 or 3v3 match. */
const team = (heroes: readonly ArcadeHero[], t: number): string =>
  heroes.filter((h) => h.team === t).map((h) => `${raceLabel(h.race)} ${h.pct ? `${String(h.pct)}% left` : 'knocked out'}`).join(', ');

/**
 * The heroes the match-end beat shows. Against the AI the player's own hero is large on every outcome (the foe sits beside it,
 * smaller; equal on a draw). In a local match the winner is large, so the headline ("Player 2 wins!") matches the portrait.
 */
export const heroesOf = (r: ArcadeResult): { winner: { id: CharacterId; name: string }; opponent: { id: CharacterId; name: string } } => {
  // A team fight shows who finished it: the first pick may be long knocked out.
  const [p1, p2] = r.finishers ?? [r.pick.player, r.pick.enemy];
  const mine = { id: p1, name: raceLabel(p1) };
  const theirs = { id: p2, name: raceLabel(p2) };
  return r.pick.local && r.outcome === 'lose' ? { winner: theirs, opponent: mine } : { winner: mine, opponent: theirs };
};

/** The one-line result summary for a local or AI match, solo or team. */
function resultSummary(r: ArcadeResult): string {
  return (r.pick.local
    ? r.heroes
      ? `P1: ${team(r.heroes, 0)}. P2: ${team(r.heroes, 1)}. `
      : `Player 1: ${raceLabel(r.pick.player)}. Player 2: ${raceLabel(r.pick.enemy)}. ` // the label brackets its element already
    : r.heroes
    ? `Your team: ${team(r.heroes, 0)}. AI (${LEVEL_LABELS[r.pick.level]}): ${team(r.heroes, 1)}. `
    : `${raceLabel(r.pick.player)} against the AI's ${raceLabel(r.pick.enemy)}, AI ${LEVEL_LABELS[r.pick.level]}.`).trim();
}

/** Render-only result art (lazy chunks, each gated inside its own module): victory still, KO fallback, KO still, KO collapse. */
export function loadResultFx(root: HTMLElement, r: ArcadeResult): void {
  // Victory still for the winner and KO still for the loser (render only, lazy chunks). The release gate inside those fx modules
  // only knows the appended heroes (CUTIN_HEROES lists them); the originals with a still are released too, so theirs is applied
  // directly.
  const base = import.meta.env.BASE_URL;
  if (r.outcome === 'win' || (r.pick.local && r.outcome !== 'draw')) {
    const hero = heroesOf(r).winner.id;
    void import('../fx/victory-still').then((m) => {
      if (m.VICTORY_HEROES.has(hero) && !CUTIN_HEROES.has(hero)) m.applyVictoryStill(root, hero, m.victoryStillUrl(base, hero));
      else m.showVictoryStill(root, hero, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', base);
    }, () => undefined);
  }
  // Roster24 heroes with no KO art: the loser's card slumps and greys (render only, gated inside fx/ko-fallback).
  // Only after a knockout: a loser on time, one who gave up or a computer that conceded keeps the plain card.
  if ((r.outcome === 'win' || r.outcome === 'lose') && r.knockout === true) {
    const win = r.outcome === 'win';
    const cards = heroesOf(r);
    // Against the computer the player's card stays first on a defeat; two players put the winner first.
    const loser = win || r.pick.local ? cards.opponent.id : cards.winner.id;
    const side = !win && !r.pick.local ? 'main' : 'side';
    void import('../fx/ko-fallback').then((m) => { m.showKoFallback(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test'); }, () => undefined);
    // KO still for the loser (the 16 approved heroes, see fx/ko-still.ts).
    void import('../fx/ko-still').then((m) => {
      if (m.KO_STILL_HEROES.has(loser) && !CUTIN_HEROES.has(loser)) m.applyKoStill(root, loser, side, m.koStillUrl(base, loser));
      else m.showKoStill(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', base);
    }, () => undefined);
    // Procedural flame/dust collapse for Fiara and Cyclonius (render only; lazy chunk, gated inside fx/ko-collapse).
    void import('../fx/ko-collapse').then((m) => { m.showKoCollapse(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', import.meta.env.BASE_URL); }, () => undefined);
  }
}

/** The match-end view: headline, summary, hero portraits and the Rematch / Change / Download actions. */
export function resultsScreenView(r: ArcadeResult, onRematch: () => void, onChange: () => void): HTMLElement {
  const replay = r.replay;
  const cards = heroesOf(r);
  // Two players with the same hero: the cards look alike, so each says whose it is (the winner's card is first).
  if (r.pick.local && cards.winner.id === cards.opponent.id) {
    const [a, b] = r.outcome === 'lose' ? [2, 1] : [1, 2];
    cards.winner.name = `P${String(a)}: ${cards.winner.name}`;
    cards.opponent.name = `P${String(b)}: ${cards.opponent.name}`;
  }
  const view = arcadeResultsView({
    heading: r.pick.local ? LOCAL_HEADINGS[r.outcome] : OUTCOME_HEADINGS[r.outcome],
    summary: resultSummary(r),
    ...cards,
    ...(r.pick.local && r.outcome !== 'draw' ? { player: r.outcome === 'win' ? (1 as const) : (2 as const) } : {}),
    tone: r.outcome === 'draw' ? 'draw' : r.outcome === 'win' || r.pick.local ? 'win' : 'loss',
    // Two players: the winner's card is on the left, so a bare "0-2" would read as the left card's 0.
    stats: r.rounds
      ? [r.pick.local ? `Rounds: P1 ${String(r.rounds[0])}, P2 ${String(r.rounds[1])}` : `Rounds ${String(r.rounds[0])}-${String(r.rounds[1])}`]
      : [],
    onRematch,
    onChange,
    ...(replay ? { onDownload: () => downloadReplay(replay) } : {}),
  });
  if (r.gaveUp) showGaveUp(view);
  // Two players' page: a button here must not hand Player 1's pad to Player 2 (ui/pad-nav).
  if (r.pick.local) view.dataset['twoPlayers'] = '';
  return view;
}
