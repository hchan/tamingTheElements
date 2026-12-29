import { SIM_VERSION } from '@core/menu-index';
import type { Agent, ReplayFile } from '../../core';
import { ghostAgent, type GhostSide } from './replay-ghost';
import { matchup, versionMark } from './replay-share';
import { TrainingDummy } from './training-dummy';

/** A saved replay as the picker sees it (a structural subset of the replay store's entry). */
export interface GhostPickEntry {
  readonly id: number;
  readonly savedAt: number;
  readonly replay: ReplayFile;
}

/** One row of the picker: the replay id, its save time and, for another game version, its mark. */
export interface GhostChoice {
  readonly id: number;
  readonly savedAt: number;
  /** "Fiara vs Pax" (player 1 first), so saves of one day read apart; absent for a damaged header. */
  readonly who?: string;
  /** Only its inputs are replayed, so another version's ghost does not fight as it did. */
  readonly mark?: string;
}

/** The rows to show, in the order given (the store lists newest first). Empty when nothing is saved. */
export function listGhostChoices(entries: readonly GhostPickEntry[], current: number = SIM_VERSION): GhostChoice[] {
  return entries.map((e) => {
    const { header } = e.replay as Partial<ReplayFile>;
    const mark = versionMark(header?.simVersion, current);
    const who = matchup(header);
    return { id: e.id, savedAt: e.savedAt, ...(who ? { who } : {}), ...(mark ? { mark } : {}) };
  });
}

/**
 * The foe for a chosen replay and side: its ghost agent (an `undefined` id picks the newest), or a standing dummy
 * when the id is unknown or nothing is saved.
 */
export function pickGhostAgent(entries: readonly GhostPickEntry[], id: number | undefined, side: GhostSide): Agent {
  const hit = id === undefined ? entries[0] : entries.find((e) => e.id === id);
  return hit ? ghostAgent(hit.replay, side) : new TrainingDummy('stand');
}
