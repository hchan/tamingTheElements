// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  webgl: true,
  created: [] as { host: HTMLElement; args: unknown[] }[],
  fail: undefined as Error | undefined,
  handle: undefined as unknown as { destroy: ReturnType<typeof vi.fn>; events: { once: ReturnType<typeof vi.fn> } },
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h.webgl }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, ...args: unknown[]) => {
    if (h.fail) return Promise.reject(h.fail);
    h.created.push({ host, args });
    return Promise.resolve(h.handle);
  },
}));

import { launchBoard, openBoard } from './board-open';
import { watchLoadingViews } from './loading-back';
import { BOARD_KEY, newBoardRun, saveBoardRun } from './board-run';
import { onNotice, resetNotices } from '../platform/storage/notices';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};
let battle: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  resetNotices();
  h.webgl = true;
  h.created.length = 0;
  h.fail = undefined;
  h.handle = { destroy: vi.fn(), events: { once: vi.fn() } };
  battle = document.createElement('div');
  battle.append(document.createElement('span'));
  document.body.append(battle);
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('openBoard', () => {
  it('replaces the battle content with a fresh #game host and starts a board run with the seed', async () => {
    const g = await openBoard(battle, 42);
    expect(g).toBe(h.handle);
    expect(battle.children).toHaveLength(1);
    expect(battle.firstElementChild?.id).toBe('game');
    expect(h.created[0]?.host).toBe(battle.firstElementChild);
    expect(h.created[0]?.args[2]).toMatchObject({ seed: 42, state: { round: 1 } });
  });

  it('resumes a saved unfinished game, unless asked for a fresh one', async () => {
    const saved = newBoardRun(9);
    saved.state.round = 3;
    saveBoardRun(localStorage, saved);
    await openBoard(battle, 42);
    expect(h.created[0]?.args[2]).toMatchObject({ seed: 9, resumed: true, state: { round: 3 } });
    await openBoard(battle, 42, true);
    expect(h.created[1]?.args[2]).toMatchObject({ seed: 42, state: { round: 1 } });
    launchBoard(battle, 43, { forceNoWebgl: false, fresh: true, current: () => true, onGame: vi.fn() });
    await settle();
    expect(h.created[2]?.args[2]).toMatchObject({ seed: 43 });
  });
});

describe('the computer level', () => {
  it('goes to a new game; a resumed one keeps its own, and an older save none', async () => {
    launchBoard(battle, 1, { forceNoWebgl: false, level: 'hard', current: () => true, onGame: vi.fn() });
    await settle();
    expect(h.created[0]?.args[2]).toMatchObject({ seed: 1, level: 'hard' });
    saveBoardRun(localStorage, newBoardRun(9, 'easy'));
    await openBoard(battle, 2, false, 'hard');
    expect(h.created[1]?.args[2]).toMatchObject({ seed: 9, level: 'easy' });
    saveBoardRun(localStorage, newBoardRun(9));
    await openBoard(battle, 3, false, 'hard');
    expect(h.created[2]?.args[2]).toMatchObject({ seed: 9, resumed: true });
    expect(h.created[2]?.args[2]).not.toHaveProperty('level');
  });
});

describe('launchBoard', () => {
  it('shows the WebGL error and starts nothing when WebGL is missing', async () => {
    h.webgl = false;
    const onGame = vi.fn();
    launchBoard(battle, 1, { forceNoWebgl: false, current: () => true, onGame });
    await settle();
    expect(battle.textContent).toContain('WebGL is required');
    expect(h.created).toHaveLength(0);
    expect(onGame).not.toHaveBeenCalled();
  });

  it('says it is loading, with the focus and a way back, until the board is on the page', async () => {
    battle.id = 'battle';
    const off = watchLoadingViews();
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => true, onGame: vi.fn() });
    const heading = battle.querySelector('h1');
    expect(heading?.textContent).toBe('Loading...');
    expect(document.activeElement).toBe(heading);
    await Promise.resolve(); // the Back link is added by a MutationObserver
    expect(battle.querySelector('a[data-loading-back]')).not.toBeNull();
    await settle();
    expect(battle.querySelector('h1')).toBeNull();
    expect(battle.querySelector('a[data-loading-back]')).toBeNull();
    off();
  });

  it('hands the game over while the screen is current', async () => {
    const onGame = vi.fn();
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => true, onGame });
    await settle();
    expect(onGame).toHaveBeenCalledWith(h.handle);
    expect(h.handle.destroy).not.toHaveBeenCalled();
  });

  it('starts no game, and reads no saved game, for a screen left while the board loaded', async () => {
    const onGame = vi.fn();
    localStorage.setItem(BOARD_KEY, '{not a board');
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => false, onGame });
    const before = [...battle.children];
    await settle();
    expect(h.created).toHaveLength(0);
    expect(onGame).not.toHaveBeenCalled();
    expect([...battle.children]).toEqual(before);
    const notices: string[] = [];
    onNotice((m) => notices.push(m))();
    expect(notices).toEqual([]);
  });

  it('shows the error screen with the message when the start fails', async () => {
    h.fail = new Error('chunk missing');
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => true, onGame: vi.fn() });
    await settle();
    expect(battle.textContent).toContain('The board could not start');
    expect(battle.querySelector('[role=alert]')?.getAttribute('data-cause')).toBe('chunk missing');
  });

  it('stays silent on a failure after the screen was left', async () => {
    h.fail = new Error('late');
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => false, onGame: vi.fn() });
    await settle();
    expect(battle.textContent).not.toContain('could not start');
  });
});
