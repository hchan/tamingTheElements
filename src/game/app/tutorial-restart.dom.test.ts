import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountTutorial, SIM_EVENT, unmountTutorial } from './tutorial';

/** Phaser stood in for: a canvas, a Guard slot that is lit, and a `destroy` that only finishes when the test says so (the real one takes a frame). */
const games = vi.hoisted(() => ({ finishDestroy: [] as (() => void)[], cardsAtBoot: [] as number[] }));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tutorial-setup', () => ({
  ABILITY_CMD: { primary: 16, secondary: 32 },
  tutorialLaunch: () => ({ arcadeView: () => undefined }),
}));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: { arcadeView: (arena: unknown, v: unknown, alpha: number) => void }) => {
    host.append(document.createElement('canvas'));
    games.cardsAtBoot.push(document.querySelectorAll('#tutorialCard').length);
    queueMicrotask(() => {
      launch.arcadeView({ actionBar: { screenSlots: () => [], currentSlots: [{ kind: 'guard', cmd: 1, highlight: true }] } }, {}, 0);
    });
    return {
      destroy: () => undefined,
      events: { once: (_event: string, fn: () => void) => { games.finishDestroy.push(fn); } },
    };
  },
}));

const send = (kind: string, ability?: number): void => {
  window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind, ability } }));
};
const cards = (): number => document.querySelectorAll('#tutorialCard').length;
const title = (): string => document.querySelector('#tutorialTitle')?.textContent ?? '';

describe('tutorial restart', () => {
  afterEach(() => {
    unmountTutorial();
    for (const done of games.finishDestroy.splice(0)) done();
    games.cardsAtBoot.length = 0;
    document.body.replaceChildren();
  });

  it('never has two lesson cards while the old battle of a scene change is still being destroyed', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    mountTutorial(container);
    await vi.waitFor(() => { expect(title()).toContain('Lesson 1'); });
    for (const [kind, ability] of [['hit', 3], ['hit', 0x102], ['super'], ['hit', 3], ['hit', 3], ['weather'], ['cleanse']] as const) send(kind, ability);
    await vi.waitFor(() => { expect(title()).toContain('Lesson 8'); });
    send('patch');
    send('hit', 3); // lesson 9 fights on the water stage
    expect(cards()).toBeLessThan(2);
    await vi.waitFor(() => { expect(games.cardsAtBoot).toHaveLength(2); });
    expect(cards()).toBe(1);
    expect(title()).toContain('Lesson 9');
    // The old screen really was still there: the check above did not pass because Phaser had already finished.
    expect(document.querySelectorAll('#battle')).toHaveLength(2);
  });

  it('takes its card away at once on leaving', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    mountTutorial(container);
    await vi.waitFor(() => { expect(cards()).toBe(1); });
    unmountTutorial();
    expect(cards()).toBe(0);
  });
});
