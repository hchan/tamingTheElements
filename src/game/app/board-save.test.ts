import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BOARD_KEY, loadBoardRun, newBoardRun, parseBoardRun, saveBoardRun, serializeBoardRun } from './board-run';
import { BOARD_NOT_SAVED, BOARD_UNREADABLE, BoardKeeper, keepBoardRun, openBoardRun } from './board-save';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { memoryStorage } from './online-quick-kit';
import type { TourStorage } from './tour-store';

const refusing: TourStorage = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('quota'); },
  removeItem: () => { throw new Error('blocked'); },
};

const saved = (round: number): TourStorage => {
  const s = memoryStorage();
  const run = newBoardRun(9);
  run.state.round = round;
  run.fights = 2;
  saveBoardRun(s, run);
  return s;
};

describe('openBoardRun', () => {
  it('starts a new game with the seed when nothing is saved', () => {
    const run = openBoardRun(42, false, memoryStorage());
    expect(run.seed).toBe(42);
    expect(run.resumed).toBeUndefined();
  });

  it('resumes a saved unfinished game', () => {
    expect(openBoardRun(42, false, saved(3))).toMatchObject({ seed: 9, fights: 2, resumed: true, state: { round: 3 } });
  });

  it('a fresh start does not read the save', () => {
    expect(openBoardRun(42, true, saved(3))).toMatchObject({ seed: 42, fights: 0 });
  });

  it('treats a finished or corrupt save as none', () => {
    const ended = memoryStorage();
    const run = newBoardRun(9);
    run.state.endedBy = 'concede';
    run.state.winner = 1;
    saveBoardRun(ended, run);
    expect(openBoardRun(42, false, ended).seed).toBe(42);
    const corrupt = memoryStorage();
    corrupt.setItem(BOARD_KEY, '{"v":1,');
    expect(openBoardRun(42, false, corrupt).seed).toBe(42);
  });

  it('starts a new game when storage refuses', () => {
    expect(openBoardRun(42, false, refusing).seed).toBe(42);
  });
});

describe('computer level of a saved game', () => {
  it('is saved and resumed', () => {
    const s = memoryStorage();
    saveBoardRun(s, newBoardRun(9, 'hard'));
    const run = openBoardRun(42, false, s);
    expect(run).toMatchObject({ resumed: true, level: 'hard' });
  });

  it('loads an older save without one, and drops an unknown one', () => {
    const old = serializeBoardRun(newBoardRun(9));
    expect(old).not.toContain('level');
    expect(parseBoardRun(old)).toMatchObject({ seed: 9 });
    expect(parseBoardRun(old)).not.toHaveProperty('level');
    const odd = JSON.stringify({ ...(JSON.parse(old) as object), level: 'impossible' });
    expect(parseBoardRun(odd)).toMatchObject({ seed: 9 });
    expect(parseBoardRun(odd)).not.toHaveProperty('level');
  });
});

describe('keepBoardRun', () => {
  it('saves an unfinished game and forgets a finished one', () => {
    const s = memoryStorage();
    const run = newBoardRun(4);
    keepBoardRun(run, s);
    expect(loadBoardRun(s)?.seed).toBe(4);
    run.state.endedBy = 'wipe';
    keepBoardRun(run, s);
    expect(s.getItem(BOARD_KEY)).toBeNull();
  });

  it('does not throw when storage refuses or is missing', () => {
    expect(() => { keepBoardRun(newBoardRun(4), refusing); keepBoardRun(newBoardRun(4), undefined); }).not.toThrow();
  });
});

describe('BoardKeeper', () => {
  it('writes only after a move, or when asked before a fight', () => {
    const s = memoryStorage();
    const keeper = new BoardKeeper(() => s);
    const run = newBoardRun(4);
    keeper.open(run);
    keeper.moved(run);
    expect(s.getItem(BOARD_KEY)).toBeNull();
    keeper.keep(run);
    expect(loadBoardRun(s)?.state.turn).toBe(0);
    run.state.turn = 1;
    keeper.moved(run);
    expect(loadBoardRun(s)?.state.turn).toBe(1);
    s.removeItem(BOARD_KEY);
    keeper.moved(run);
    expect(s.getItem(BOARD_KEY)).toBeNull();
  });
});

describe('a Board game that cannot be saved or read is reported', () => {
  const heard: string[] = [];
  let off = (): void => undefined;
  beforeEach(() => {
    resetNotices();
    heard.length = 0;
    off = onNotice((m, withdrawn) => {
      if (!withdrawn) heard.push(m);
    });
  });
  afterEach(() => { off(); });

  it('says once that the game is not being saved, and again only after a save has worked', () => {
    let full = true;
    const data = memoryStorage();
    const s: TourStorage = {
      getItem: (k) => data.getItem(k),
      removeItem: (k) => { data.removeItem(k); },
      setItem: (k, v) => { if (full) throw new Error('quota'); data.setItem(k, v); },
    };
    const keeper = new BoardKeeper(() => s);
    const run = newBoardRun(4);
    keeper.keep(run);
    keeper.keep(run);
    expect(heard).toEqual([BOARD_NOT_SAVED]);
    full = false;
    keeper.keep(run);
    full = true;
    keeper.keep(run);
    expect(heard).toEqual([BOARD_NOT_SAVED, BOARD_NOT_SAVED]);
  });

  it('takes the notice back once a save works, also from a later visit to the Board', () => {
    const withdrawn: boolean[] = [];
    const stop = onNotice((m, gone) => {
      if (m === BOARD_NOT_SAVED) withdrawn.push(gone === true);
    });
    new BoardKeeper(() => refusing).keep(newBoardRun(4));
    new BoardKeeper(() => memoryStorage()).keep(newBoardRun(4));
    expect(withdrawn).toEqual([false, true]);
    stop();
  });

  it('says so when the stored game cannot be read, and leaves the stored text alone', () => {
    const s = memoryStorage();
    s.setItem(BOARD_KEY, '{"v":1,');
    openBoardRun(42, false, s);
    expect(heard).toEqual([BOARD_UNREADABLE]);
    expect(s.getItem(BOARD_KEY)).toBe('{"v":1,');
  });

  it('says nothing for no save, a readable one, a fresh start or blocked storage', () => {
    openBoardRun(42, false, memoryStorage());
    openBoardRun(42, false, saved(3));
    const bad = memoryStorage();
    bad.setItem(BOARD_KEY, 'junk');
    openBoardRun(42, true, bad);
    openBoardRun(42, false, refusing);
    expect(heard).toEqual([]);
  });
});
