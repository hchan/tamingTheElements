import { BOARD_KEY, clearBoardRun, loadBoardRun, newBoardRun, saveBoardRun, type BoardRun } from './board-run';
import { browserTourStorage, type TourStorage } from './tour-store';
import { watchStoredKey } from '../platform/storage/watch-stored-key';
import { notify, withdraw } from '../platform/storage/notices';

/** When the Board reads and writes its saved game (docs/design/archon-board.md "Saving"). Storage that is missing or refuses never stops play. */

export const BOARD_NOT_SAVED = 'Your Board game is not being saved: browser storage is blocked or full. Keep this tab open.';
export const BOARD_OTHER_TAB = 'Your Board game was changed in another tab. Reload this page to avoid overwriting it.';
export const BOARD_UNREADABLE = 'Your saved Board game could not be read, so a new one has started.';

/** The game the Board opens with: the saved unfinished one, unless `fresh` (an explicit `?seed=`) or there is none. */
export function openBoardRun(seed: number, fresh: boolean, storage = browserTourStorage()): BoardRun {
  const saved = fresh ? undefined : loadBoardRun(storage);
  if (!fresh && !saved && hasStoredGame(storage)) notify(BOARD_UNREADABLE);
  return saved?.state.endedBy === null ? { ...saved, resumed: true } : newBoardRun(seed);
}

function hasStoredGame(storage: TourStorage | undefined): boolean {
  try {
    return (storage?.getItem(BOARD_KEY) ?? null) !== null;
  } catch {
    return false;
  }
}

/** Writes an unfinished game; a finished one is forgotten, so it is never resumed. False when an unfinished game could not be written. */
export function keepBoardRun(run: BoardRun, storage: TourStorage | undefined): boolean {
  if (run.state.endedBy === null) return saveBoardRun(storage, run);
  clearBoardRun(storage);
  return true;
}

/** The "not being saved" notice is up. Module-wide: each visit to the Board makes its own keeper. */
let complained = false;

/** The scene's side of saving: it calls `moved` every frame and only a completed move (or an ending) writes. */
export class BoardKeeper {
  private last = '';
  /** Set while writes fail, so the player is told once and not after every move. */
  private failing = false;
  private readonly storage: () => TourStorage | undefined;

  constructor(storage: () => TourStorage | undefined = browserTourStorage) {
    this.storage = storage;
  }

  /** Tells the player when another tab writes the saved game, which this one would overwrite. Returns the function that stops. */
  watch(): () => void {
    return watchStoredKey(BOARD_KEY, () => { notify(BOARD_OTHER_TAB); });
  }

  /** A game just put on screen: remembered, not written, so only looking at a board leaves the save alone. */
  open(run: BoardRun): void {
    this.last = stamp(run);
  }

  moved(run: BoardRun): void {
    if (stamp(run) !== this.last) this.keep(run);
  }

  /** Writes now: before a fight, so leaving during it returns to the board as it was, same side to play. */
  keep(run: BoardRun): void {
    this.last = stamp(run);
    const kept = keepBoardRun(run, this.storage());
    if (!kept && !this.failing) {
      notify(BOARD_NOT_SAVED);
      complained = true;
    } else if (kept && complained) {
      withdraw(BOARD_NOT_SAVED); // a write that works takes the notice back, also one from an earlier visit
      complained = false;
    }
    this.failing = !kept;
  }
}

/** Changes with every completed move, pass, fight and ending. */
function stamp({ seed, fights, state }: BoardRun): string {
  return [seed, state.round, state.turn, fights, state.endedBy].join('|');
}
