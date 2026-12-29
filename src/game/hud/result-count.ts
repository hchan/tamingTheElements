import {
  createMatch, createRenderView, SimEventKind, step,
  type LockstepSession, type MatchSetup, type RenderView, type SimEvent,
} from '@core/index';
import { eventsFor, teamFor } from '../platform/local-side';
import { HealthLedger, ResultTally, healthPct, resultCard, type ResultCard } from './round-result';

/**
 * The counting behind the result cards. Online, the events shown come from predicted ticks, and a count cannot take a
 * rolled-back hit out again, so the Arena publishes its `ConfirmedFight` and the fight is counted a second time from
 * commands no rollback can change any more.
 */

/** Game registry key of an online Arena's `ConfirmedFight`. */
export const CONFIRMED_FIGHT_KEY = 'tte-confirmed-fight';

export interface ConfirmedFight {
  readonly setup: MatchSetup;
  commandLog(): readonly [readonly number[], readonly number[]];
  /** How many ticks from the start are final. */
  finalTicks(): number;
}

/** Publishes `session`'s fight for the result view; does nothing without a session that predicts (`rollbackWindow` 0). */
export function publishConfirmedFight(
  registry: { set(key: string, value: unknown): unknown },
  setup: MatchSetup,
  session: Pick<LockstepSession, 'simTick' | 'status' | 'commandLog'> | undefined,
  rollbackWindow: number,
): void {
  if (!session || rollbackWindow <= 0) return;
  const fight: ConfirmedFight = {
    setup,
    commandLog: () => session.commandLog(),
    // The session never steps further than the window past the peer's last input, and confirms all of it at the end.
    finalTicks: () => (session.status === 'ended' ? session.simTick : session.simTick - rollbackWindow),
  };
  registry.set(CONFIRMED_FIGHT_KEY, fight);
}

export const confirmedFightOf = (scene: { readonly registry?: { get(key: string): unknown } | undefined }): ConfirmedFight | undefined =>
  scene.registry?.get(CONFIRMED_FIGHT_KEY) as ConfirmedFight | undefined;

/** True for the events a result card comes with. */
export const closes = (e: SimEvent): boolean => e.kind === SimEventKind.roundEnded || e.kind === SimEventKind.matchEnded;

/** The local side's fighters' health, for the result card's health percentage. */
function rosterOf(view: RenderView, side: 0 | 1): { hp: number; maxHp: number }[] {
  const mine: { hp: number; maxHp: number }[] = [];
  view.forEachCharacter((c) => {
    if (c.team === side) mine.push({ hp: c.hp, maxHp: c.maxHp });
  });
  return mine;
}

/** Counts one timeline of a fight: the events of its `view`, told from `side`. */
export function resultCounter(view: RenderView, side: 0 | 1, localTwo: boolean) {
  const magic = (): boolean => view.magicCleanse !== undefined;
  const tally = new ResultTally(magic);
  // Two players at one screen: Player 2's numbers are counted too (`side` is then Player 1's, 0).
  const second = localTwo ? new ResultTally(magic, 1) : undefined;
  const team: number[] = [];
  const teamOf = (id: number): number => team[id] ?? -1;
  // What each fighter had before the coming tick: the damage counted is capped at it.
  const health = new HealthLedger();
  const noteHealth = (): void => {
    view.forEachCharacter((c) => { health.note(c.id, c.hp); });
  };
  noteHealth();

  return {
    noteHealth,
    /** How the round in hand was decided, '' while it is not. */
    how: () => tally.how,
    /** The card of the round or match that `end` closes, from what was counted so far. */
    card(end: SimEvent): ResultCard {
      const match = end.kind === SimEventKind.matchEnded;
      const of = match ? 'match' : 'round';
      const sudden = view.arcade()?.sudden === true;
      return resultCard({
        round: match ? 0 : view.arcade()?.round ?? 0, winner: end['winner'] ?? -1, won: [end['won0'] ?? 0, end['won1'] ?? 0],
        how: tally.how, perfect: tally.perfect, healthPct: healthPct(rosterOf(view, side), sudden), tally: tally[of],
        player2: second && { healthPct: healthPct(rosterOf(view, 1), sudden), tally: second[of] },
      });
    },
    /** Counts the events of the ticks just stepped, handing each on once it is counted. */
    count(events: readonly SimEvent[], each: (e: SimEvent) => void): void {
      team.length = 0;
      view.forEachCharacter((c) => {
        team[c.id] = teamFor(c.team, side); // the events arrive already told from the local side
      });
      const counted = health.capped(events);
      noteHealth();
      for (const e of counted) {
        tally.consume(e, teamOf, counted);
        second?.consume(e, teamOf, counted);
        each(e);
      }
    },
    withdraw(gone: readonly SimEvent[]): void {
      for (const e of gone) {
        tally.withdraw(e, teamOf);
        second?.withdraw(e, teamOf);
      }
    },
  };
}

/** The online fight counted from final commands only, on a world of its own; `ended` gets each card as it becomes final. */
export function confirmedCount(fight: ConfirmedFight, side: 0 | 1, ended: (end: SimEvent, card: ResultCard) => void) {
  const world = createMatch(fight.setup);
  const counter = resultCounter(createRenderView(world), side, false);
  let tick = 0;
  return {
    /** Counts the ticks that became final since the last call. */
    advance(): void {
      const [one, two] = fight.commandLog();
      for (const final = fight.finalTicks(); tick < final; tick++) {
        counter.count(eventsFor(step(world, [one[tick] ?? 0, two[tick] ?? 0]), side), (e) => {
          if (closes(e)) ended(e, counter.card(e));
        });
      }
    },
    /**
     * The card for a shown `end` this count has not reached: after a K.O. everything that counts is already final. Undefined
     * on time over, which ends the round on the tick it is decided.
     */
    preview: (end: SimEvent): ResultCard | undefined => (counter.how() === '' ? undefined : counter.card(end)),
  };
}
