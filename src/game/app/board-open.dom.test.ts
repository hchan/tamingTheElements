// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  webgl: true,
  created: [] as { host: HTMLElement; args: unknown[] }[],
  fail: undefined as Error | undefined,
  handle: undefined as unknown as { destroy: ReturnType<typeof vi.fn>; events: { once: ReturnType<typeof vi.fn> } },
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h.webgl }));
vi.mock('./board-run', () => ({ newBoardRun: (seed: number) => ({ boardSeed: seed }) }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, ...args: unknown[]) => {
    if (h.fail) return Promise.reject(h.fail);
    h.created.push({ host, args });
    return Promise.resolve(h.handle);
  },
}));

import { launchBoard, openBoard } from './board-open';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};
let battle: HTMLElement;

beforeEach(() => {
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
    expect(h.created[0]?.args[2]).toEqual({ boardSeed: 42 });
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

  it('hands the game over while the screen is current', async () => {
    const onGame = vi.fn();
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => true, onGame });
    await settle();
    expect(onGame).toHaveBeenCalledWith(h.handle);
    expect(h.handle.destroy).not.toHaveBeenCalled();
  });

  it('destroys a game that finished loading after the screen was left', async () => {
    const onGame = vi.fn();
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => false, onGame });
    await settle();
    expect(onGame).not.toHaveBeenCalled();
    expect(h.handle.destroy).toHaveBeenCalledWith(true);
  });

  it('shows the error screen with the message when the start fails', async () => {
    h.fail = new Error('chunk missing');
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => true, onGame: vi.fn() });
    await settle();
    expect(battle.textContent).toContain('The board could not start');
    expect(battle.textContent).toContain('chunk missing');
  });

  it('stays silent on a failure after the screen was left', async () => {
    h.fail = new Error('late');
    launchBoard(battle, 5, { forceNoWebgl: false, current: () => false, onGame: vi.fn() });
    await settle();
    expect(battle.textContent).not.toContain('could not start');
  });
});
