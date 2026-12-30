import type { ReplayFile } from '@core/menu-index';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { UiFlags } from '../platform/flags';
import type { ReplayStore } from '../platform/storage/replay-store';
import type { SaveStore } from '../platform/storage/save-store';
import type { TesterSession } from '../platform/tester/session';
import type { ResultReport } from './garrison-cap';
import { OwedFights } from './owed-fights';

// Leaf module (no flow-screens / flow-results imports): the shared flow context types.

export interface FlowDeps {
  readonly store: SaveStore;
  readonly flags: UiFlags;
  readonly now: () => number;
  readonly navigate: (route: string) => void;
  /** `navigate` that takes over the current history entry, for a screen that only passes the player on. */
  readonly replace: (route: string) => void;
  /** Local replay store; only written to when recording is on. */
  readonly replays: ReplayStore;
  /** Tester-mode session; defaults to the app-wide one (off until the cheat code is entered). */
  readonly tester?: TesterSession;
}

export interface Pending {
  readonly ui: UiSetup;
  readonly seed: number;
}

/** Mutable flow state shared by the screen builders (one per AppFlow). */
export class FlowState {
  pending: Pending | undefined;
  report: ResultReport | undefined;
  /** Display name of the opponent lead (keys of OPPONENT_QUOTES), for the victory quote. */
  opponentName: string | undefined;
  /** Seed of the finished fight, for the defeat quote. */
  matchSeed = 0;
  lastReplay: ReplayFile | undefined;
  /** Filled by the results screen's "Watch replay"; the viewer pops it once on mount. */
  readonly watching: ReplayFile[] = [];
  /**
   * Finished fights whose save failed; the results screen offers a retry. Each is applied to the save as it is then,
   * not as it was at match end, so a retry keeps what was saved in between.
   */
  readonly owed = new OwedFights();
  saveError = '';
  /** The slot the last result was written to when it was played; undefined when it was not saved. */
  writtenTo: 'real' | 'throwaway' | undefined;
  /** Chapter whose objectives the last result met (so the results screen can point at Current Objectives), or undefined. */
  objectivesChapter: number | undefined;
  /** The last fight was played on a save that another has since replaced, so it was not added. */
  otherSave = false;
  failedOnce = false;
}

/** What the screen builders need from AppFlow. */
export interface FlowCtx {
  readonly deps: FlowDeps;
  readonly state: FlowState;
  readonly session: TesterSession;
  seed(): number;
  recording(): boolean;
}
