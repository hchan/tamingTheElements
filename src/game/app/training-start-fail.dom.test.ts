// @vitest-environment happy-dom
// Phaser can refuse to start after detectWebgl passed: Training says so, keeps its way out, and holds nothing back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { teardown } from '../platform/test-hook';
import { flushMacrotask } from './flow-kit';
import { createTrainingPage, type TrainingPage } from './training';

const h = vi.hoisted(() => ({ refuse: false, started: 0, webgl: true }));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h.webgl }));
// Like Phaser, a game says `destroy` only once: destroying it again is never answered.
vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    if (h.refuse) throw new Error('Framebuffer status: Incomplete Attachment');
    h.started += 1;
    let done: (() => void) | undefined;
    let gone = false;
    return {
      destroy: () => {
        if (gone) return;
        gone = true;
        queueMicrotask(() => done?.());
      },
      events: { once: (_e: string, fn: () => void) => { done = fn; } },
    };
  },
}));

describe('training page when the fight cannot start', () => {
  let page: TrainingPage;
  const logged = vi.fn();
  const rejections: unknown[] = [];
  const onReject = (e: unknown): void => { rejections.push(e); };
  const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;

  const alert = (): Element | null => page.root.querySelector('#trainingArena [role="alert"]');
  const open = (): void => {
    page = createTrainingPage(document, undefined, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
  };
  const reset = (): void => {
    const button = [...page.root.querySelectorAll('button')].find((b) => b.textContent.startsWith('Reset position'));
    if (!button) throw new Error('no Reset position button');
    button.click();
  };

  beforeEach(() => {
    h.refuse = false;
    h.started = 0;
    h.webgl = true;
    rejections.length = 0;
    logged.mockClear();
    vi.spyOn(console, 'error').mockImplementation(logged);
    proc.on('unhandledRejection', onReject);
  });
  afterEach(() => {
    page.dispose();
    proc.off('unhandledRejection', onReject);
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('says so with a way back to the menu, logs it once and raises no unhandled rejection', async () => {
    h.refuse = true;
    open();
    await vi.waitFor(() => { expect(alert()).not.toBeNull(); });
    await flushMacrotask();
    expect(alert()?.querySelector('h1')?.textContent).toBe('Training could not start');
    expect(alert()?.querySelector('a')?.getAttribute('href')).toBe('#main');
    expect(logged).toHaveBeenCalledTimes(1);
    expect(rejections).toEqual([]);
  });

  it('says where the fight would be that this browser cannot draw one', async () => {
    h.webgl = false;
    open();
    await flushMacrotask();
    expect(alert()?.querySelector('h1')?.textContent).toBe('WebGL is required');
    expect(h.started).toBe(0);
  });

  it('takes the message away once Reset position starts a fight', async () => {
    h.refuse = true;
    open();
    await vi.waitFor(() => { expect(alert()).not.toBeNull(); });
    h.refuse = false;
    reset();
    await vi.waitFor(() => { expect(h.started).toBe(1); });
    expect(alert()).toBeNull();
    expect(page.root.querySelector('#trainingArena #game')).not.toBeNull();
  });

  it('does not wait on the old fight again after a restart failed', async () => {
    open();
    await vi.waitFor(() => { expect(h.started).toBe(1); });
    h.refuse = true;
    reset();
    await vi.waitFor(() => { expect(alert()).not.toBeNull(); });
    page.dispose();
    let settled = false;
    void teardown.settled.then(() => { settled = true; });
    await flushMacrotask();
    expect(settled).toBe(true);
  });
});
