import { clearBoardRun, loadBoardRun, newBoardRun, saveBoardRun, type BoardRun } from './board-run';
import { browserTourStorage, type TourStorage } from './tour-store';

/** When the Board reads and writes its saved game (docs/design/archon-board.md "Saving"). Storage that is missing or refuses never stops play. */

/** The game the Board opens with: the saved unfinished one, unless `fresh` (an explicit `?seed=`) or there is none. */
export function openBoardRun(seed: number, fresh: boolean, storage = browserTourStorage()): BoardRun {
  const saved = fresh ? undefined : loadBoardRun(storage);
  return saved?.state.endedBy === null ? { ...saved, resumed: true } : newBoardRun(seed);
}

/** Writes an unfinished game; a finished one is forgotten, so it is never resumed. */
export function keepBoardRun(run: BoardRun, storage: TourStorage | undefined): void {
  if (run.state.endedBy === null) saveBoardRun(storage, run);
  else clearBoardRun(storage);
}

/** The scene's side of saving: it calls `moved` every frame and only a completed move (or an ending) writes. */
export class BoardKeeper {
  private last = '';
  private readonly storage: () => TourStorage | undefined;

  constructor(storage: () => TourStorage | undefined = browserTourStorage) {
    this.storage = storage;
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
    keepBoardRun(run, this.storage());
  }
}

/** Changes with every completed move, pass, fight and ending. */
function stamp({ seed, fights, state }: BoardRun): string {
  return [seed, state.round, state.turn, fights, state.endedBy].join('|');
}
