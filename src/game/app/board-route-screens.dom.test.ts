// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetPicks } from '@ui/screens/kept-pick';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';

const h = vi.hoisted(() => ({ boards: [] as number[], fresh: [] as (boolean | undefined)[], levels: [] as (string | undefined)[], fights: 0 }));

vi.mock('phaser', () => ({ default: { Scene: class { constructor(public key: string) {} } } }));
vi.mock('./board-open', () => ({
  launchBoard: (_b: HTMLElement, seed: number, o: { fresh?: boolean; level?: string }) => {
    h.levels.push(o.level);
    h.boards.push(seed);
    h.fresh.push(o.fresh);
  },
}));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    h.fights += 1;
    return { destroy: () => undefined, events: { once: () => undefined } };
  },
}));
vi.mock('@ui/screens/tour-select', () => ({ enhanceStage: () => undefined }));
vi.mock('./arcade-setup', () => ({ arcadeLaunch: () => ({ setup: {} }) }));

import { mountArcade, unmountArcade } from './arcade-versus';
import { tourScreen } from './tour';
import { newBoardRun } from './board-run';
import type { BoardFrameModel } from './board-frame';
import { contestFor, make } from '../scenes/board-scene-testkit';

const FLAGS = { ...DEFAULT_UI_FLAGS, seed: 7 };
const [A, B, C] = ARCADE_RACES;
let host: HTMLElement;

beforeEach(() => {
  forgetPicks();
  h.boards.length = 0;
  h.fresh.length = 0;
  h.levels.length = 0;
  h.fights = 0;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  unmountArcade();
  document.body.replaceChildren();
});

const submit = (): void => {
  host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};
const tickBoard = (on: boolean): void => {
  const b = host.querySelector<HTMLInputElement>('#boardToggle');
  if (!b) throw new Error('no Board toggle');
  b.checked = on;
  b.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('Versus start routing', () => {
  const mountVersus = (): void => {
    mountArcade(host, { flags: FLAGS, now: () => 1, navigate: vi.fn(), replays: { add: vi.fn() } });
  };

  it('shows the Board toggle with no URL flag, unticked', () => {
    mountVersus();
    expect(host.querySelector<HTMLInputElement>('#boardToggle')?.checked).toBe(false);
  });

  // The Tab order the browser walks (tests/e2e/arcade-tag.spec.ts): a new control among the options shows up here first.
  it('puts the Board tick box after the option groups and before the roster', () => {
    mountVersus();
    const ids = [...host.querySelectorAll<HTMLElement>('select, input[type=checkbox], button')].map((e) => e.id).filter(Boolean);
    const heroPulldowns = ['arcadePlayer', 'arcadePartner', 'arcadePartner2', 'arcadeEnemy', 'arcadeEnemyPartner', 'arcadeEnemyPartner2']; // out of the Tab order
    expect(ids.slice(ids.indexOf('arcadeSize'), ids.indexOf('roster-player') + 1).filter((id) => !heroPulldowns.includes(id)))
      .toEqual(['arcadeSize', 'arcadeLevel', 'arcadeHandicap', 'arcadeStage', 'boardToggle', 'roster-player']);
  });

  it('ticked Board starts the Board, not the fight', () => {
    mountVersus();
    tickBoard(true);
    submit();
    expect(h.boards).toEqual([7]);
    expect(host.querySelector('#battle')).not.toBeNull();
    expect(h.fights).toBe(0);
  });

  it('an explicit seed asks for a new game; without one a saved game may resume', () => {
    mountVersus();
    tickBoard(true);
    submit();
    unmountArcade();
    mountArcade(host, { flags: { ...FLAGS, seed: null }, now: () => 3, navigate: vi.fn(), replays: { add: vi.fn() } });
    tickBoard(true);
    submit();
    expect(h.boards).toEqual([7, 3]);
    expect(h.fresh).toEqual([true, false]);
  });

  it('ticked Board starts the Board with no hero picked', () => {
    mountVersus();
    const player = host.querySelector('#arcadePlayer') as HTMLSelectElement;
    player.value = '';
    player.dispatchEvent(new Event('change', { bubbles: true }));
    submit();
    expect(host.querySelector('#battle')).toBeNull();
    tickBoard(true);
    submit();
    expect(h.boards).toEqual([7]);
  });

  it('starts the Board at the chosen AI level, also with an empty hero slot, and remembers it', () => {
    mountVersus();
    const choose = (id: string, value: string): void => {
      const s = host.querySelector(id) as HTMLSelectElement;
      s.value = value;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    };
    choose('#arcadePlayer', '');
    choose('#arcadeLevel', 'hard');
    tickBoard(true);
    submit();
    expect(h.levels).toEqual(['hard']);
    unmountArcade();
    mountVersus();
    expect((host.querySelector('#arcadeLevel') as HTMLSelectElement).value).toBe('hard');
    choose('#arcadeLevel', 'normal'); // the remembered pick is module state, so put it back
    tickBoard(true);
    submit();
  });

  it('Escape on the Board goes back to the menu', () => {
    const navigate = vi.fn();
    mountArcade(host, { flags: FLAGS, now: () => 1, navigate, replays: { add: vi.fn() } });
    tickBoard(true);
    submit();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(navigate).toHaveBeenCalledWith('main');
  });

  it('unticked Board starts the normal fight', async () => {
    mountVersus();
    tickBoard(false);
    submit();
    await vi.waitFor(() => {
      expect(host.querySelector('#battle')).not.toBeNull();
    });
    expect(h.boards).toEqual([]);
  });
});

describe('Escape on a running Board', () => {
  /** Each test's scene is shut down, so no Escape claim outlives it. */
  const teardown: (() => void)[] = [];
  afterEach(() => { for (const off of teardown.splice(0)) off(); });

  /** The Versus screen on its Board route, with a real Board scene on stand-in Phaser parts behind it. */
  function onBoard() {
    const navigate = vi.fn();
    mountArcade(host, { flags: FLAGS, now: () => 1, navigate, replays: { add: vi.fn() } });
    tickBoard(true);
    submit();
    const board = make();
    board.scene.create(newBoardRun(1));
    const model = (board.scene as unknown as { model: BoardFrameModel }).model;
    teardown.push(() => { board.scene.shutdown(); });
    /** The browser's order: the page's listener first, then Phaser, which skips a handled event. */
    const escape = (repeat = false): void => {
      const e = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', repeat, cancelable: true, bubbles: true });
      document.dispatchEvent(e);
      if (!e.defaultPrevented) board.press('Escape', repeat);
    };
    return { ...board, model, navigate, escape };
  }
  const contest = (b: ReturnType<typeof onBoard>): void => {
    const { piece, targets } = contestFor(b.model.run);
    b.model.cursor = { x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    b.press('Enter');
    b.scene.update(0);
  };

  it('with a hero selected only drops the selection; a held key does not then leave; a second press leaves', () => {
    const b = onBoard();
    const piece = b.model.run.state.pieces.find((p) => p.side === 0);
    b.model.cursor = { x: piece?.x ?? 0, y: piece?.y ?? 0, selected: -1, targets: [] };
    b.press('Enter');
    b.scene.update(0);
    expect(b.model.cursor.selected).not.toBe(-1);
    b.escape();
    b.scene.update(16);
    expect(b.model.cursor.selected).toBe(-1);
    b.escape(true);
    expect(b.navigate).not.toHaveBeenCalled();
    b.release('Escape');
    b.escape();
    expect(b.navigate).toHaveBeenCalledWith('main');
  });

  it('does not leave during the split flash or while the fight is pending', () => {
    const b = onBoard();
    contest(b);
    b.escape();
    b.scene.update(10_000); // the flash is over; the fight is still out
    b.release('Escape');
    b.escape();
    expect(b.navigate).not.toHaveBeenCalled();
  });

  it('does not leave while the result card is up', async () => {
    const b = onBoard();
    b.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 20, defenderHp: 0 });
    contest(b);
    await Promise.resolve();
    await Promise.resolve();
    b.escape();
    expect(b.navigate).not.toHaveBeenCalled();
  });

  it('with a give-up question open only drops the question', () => {
    const b = onBoard();
    b.press('Backspace');
    b.scene.update(0);
    b.escape();
    b.scene.update(16);
    expect(b.navigate).not.toHaveBeenCalled();
    b.release('Escape');
    b.escape();
    expect(b.navigate).toHaveBeenCalledWith('main');
    expect(b.model.run.state.endedBy).toBeNull();
  });

  it('leaves again once the Board is shut down', () => {
    const b = onBoard();
    b.press('Backspace');
    b.scene.update(0);
    b.scene.shutdown();
    b.escape();
    expect(b.navigate).toHaveBeenCalledWith('main');
  });
});

describe('World Tour start routing', () => {
  const mountTour = (): void => {
    tourScreen({
      flags: FLAGS,
      navigate: vi.fn(),
      storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
      randomSeed: () => 99,
    }).mount(host);
  };
  const pick = (): void => {
    for (const [id, v] of [['arcadeHero1', A], ['arcadeHero2', B], ['arcadeHero3', C]] as const) {
      (host.querySelector(`#${id}`) as HTMLSelectElement).value = v ?? '';
    }
    submit();
  };

  it('has no Board toggle: a board run does not use the tour ladder', () => {
    mountTour();
    expect(host.querySelector('#boardToggle')).toBeNull();
    pick();
    expect(h.boards).toEqual([]);
    expect(host.querySelector('#tourStage')).not.toBeNull();
  });
});
