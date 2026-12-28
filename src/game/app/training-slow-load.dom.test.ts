// @vitest-environment happy-dom
// Training on a slow connection: the empty stage says it is loading, and a long wait lets a pad go back.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SLOW_LOAD_MS } from '../boot/game-guard';
import { createTrainingPage } from './training';

const h = vi.hoisted(() => {
  let open: () => void = () => undefined;
  const gate = new Promise<void>((r) => { open = r; });
  return { gate, arrive: (): void => { open(); } };
});

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', async () => {
  await h.gate;
  return { createGame: () => ({ destroy: () => undefined, events: { once: (_e: string, fn: () => void) => { fn(); } } }) };
});

describe('training page while the fight is downloading', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('says Loading... on the stage and, once the wait is long, marks Back for a pad until the game is there', async () => {
    vi.useFakeTimers();
    const page = createTrainingPage(document, undefined, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    const stage = (): string | undefined => page.root.querySelector('#trainingArena')?.textContent;
    const padBack = (): string | null | undefined => page.root.querySelector('[data-loading-back]')?.getAttribute('href');
    expect(stage()).toBe('Loading...');
    vi.advanceTimersByTime(SLOW_LOAD_MS - 1);
    expect(padBack()).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(padBack()).toBe('#help');
    h.arrive();
    await vi.waitFor(() => { expect(page.root.querySelector('#trainingArena #game')).not.toBeNull(); });
    expect(stage()).toBe('');
    expect(padBack()).toBeUndefined();
    page.dispose();
  });
});
