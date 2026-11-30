// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage } from './training';
import { TrainingDummy } from './training-dummy';

const click = (page: ReturnType<typeof createTrainingPage>, row: string): void => {
  page.root.querySelector<HTMLButtonElement>(`[data-row=${row}]`)?.click();
};

describe('training page live match', () => {
  it('starts a dummy match; the panel mode reaches the live dummy and Reset restarts', async () => {
    const launches: ArenaLaunch[] = [];
    const stop = vi.fn();
    const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop }));
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    const first = launches[0]?.enemy as TrainingDummy;
    expect(first).toBeInstanceOf(TrainingDummy);
    expect(first.getMode()).toBe('stand');

    click(page, 'dummyMode');
    expect(first.getMode()).not.toBe('stand');
    const chosen = first.getMode();

    click(page, 'reset');
    expect(launches).toHaveLength(2);
    const second = launches[1]?.enemy as TrainingDummy;
    expect(second).not.toBe(first);
    expect(second.getMode()).toBe(chosen);

    page.dispose();
    expect(stop).toHaveBeenCalledOnce();
    click(page, 'reset');
    expect(launches).toHaveLength(2);
  });

  it('a finished match restarts instead of showing results', async () => {
    const launches: ArenaLaunch[] = [];
    createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: () => undefined }));
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    launches[0]?.onRestart?.();
    expect(launches).toHaveLength(2);
  });
});

describe('training page dummy clip', () => {
  const status = (page: ReturnType<typeof createTrainingPage>): string =>
    page.root.querySelector('[data-row=clipStatus]')?.textContent ?? '';

  it('record, stop and clear drive the slot and the live dummy clip', async () => {
    vi.useFakeTimers();
    try {
      const launches: ArenaLaunch[] = [];
      const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: () => undefined }));
      await vi.waitFor(() => { expect(launches).toHaveLength(1); });
      const dummy = launches[0]?.enemy as TrainingDummy;
      const loadClip = vi.spyOn(dummy, 'loadClip');
      expect(status(page)).toBe('Dummy clip: none');

      click(page, 'clipRecord');
      expect(status(page)).toBe('Dummy clip: recording...');
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
      vi.advanceTimersByTime(100);
      click(page, 'clipStop');
      expect(status(page)).toMatch(/^Dummy clip: \d+f/);
      expect(loadClip.mock.lastCall?.[0].length).toBeGreaterThan(0);

      click(page, 'clipClear');
      expect(status(page)).toBe('Dummy clip: none');
      expect(loadClip).toHaveBeenLastCalledWith([]);
      page.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
