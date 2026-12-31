// @vitest-environment happy-dom
/** A mouse has no other way off the Board: it shows a Back to menu link, put away while a contest's fight is on. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: () => Promise.resolve({}) }));
vi.mock('./arcade-setup', () => ({ arcadeLaunch: () => ({}) }));
vi.mock('./tour-match', () => ({ seedForStage: () => 1 }));

import { openBoard } from './board-open';
import { arenaFightRunner } from '../scenes/board-fight-runner';
import type { FightRequest } from './board-run';

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

const backLink = (): HTMLAnchorElement | null => document.querySelector<HTMLAnchorElement>('#game a[href="#main"]');

async function onBoard(): Promise<void> {
  const battle = document.createElement('div');
  battle.id = 'battle';
  document.body.append(battle);
  await openBoard(battle, 7);
}

describe('the Board and a mouse', () => {
  it('has a Back to menu link', async () => {
    await onBoard();
    expect(backLink()?.textContent).toBe('Back to menu');
    expect(backLink()?.hidden).toBe(false);
  });

  it('puts the link away for a contest and brings it back with the result', async () => {
    await onBoard();
    let wake: () => void = () => undefined;
    let flashed: () => void = () => undefined;
    const launched = vi.fn();
    const board = {
      events: { once: (_: string, fn: () => void) => { wake = fn; } },
      time: { delayedCall: (_: number, fn: () => void) => { flashed = fn; } },
      scene: { sleep: vi.fn(), wake: () => { wake(); }, stop: vi.fn(), remove: vi.fn(), add: vi.fn(), get: () => ({}), launch: launched },
    };
    let done: (r: unknown) => void = () => undefined;
    const setup = await import('./arcade-setup');
    vi.spyOn(setup, 'arcadeLaunch').mockImplementation(((_p: unknown, _s: unknown, o: { onResult: (r: unknown) => void }) => {
      done = o.onResult;
      return {};
    }) as never);
    const req = { attackerHero: 'fiara', defenderHero: 'treenoc', matchSeed: 1, stage: 'void' } as unknown as FightRequest;
    const fight = arenaFightRunner(board as unknown as Phaser.Scene)(req, 0);
    await vi.waitFor(() => { expect(backLink()?.hidden).toBe(true); });
    await vi.waitFor(() => { flashed(); expect(launched).toHaveBeenCalled(); });
    expect(backLink()?.hidden).toBe(true);
    done({ outcome: 'win' });
    await fight;
    expect(backLink()?.hidden).toBe(false);
  });
});
