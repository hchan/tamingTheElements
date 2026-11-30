import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import type { DesyncReport } from '../net/desync-report';
import { downloadReport, replayFilename } from './download';

const replay = (seed: number, tickCount: number): ReplayFile => ({ header: { seed, tickCount } }) as unknown as ReplayFile;

describe('replayFilename', () => {
  it('joins seed and tick count into the .replay.json name', () => {
    expect(replayFilename(replay(1234, 5000))).toBe('tte-1234-5000.replay.json');
  });

  it('prints zero and negative seeds as plain numbers', () => {
    expect(replayFilename(replay(0, 0))).toBe('tte-0-0.replay.json');
    expect(replayFilename(replay(-7, 12))).toBe('tte--7-12.replay.json');
  });
});

describe('downloadReport', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('clicks a named anchor and revokes the object URL only after the delay', () => {
    vi.useFakeTimers();
    const create = vi.fn(() => 'blob:fake');
    const revoke = vi.fn();
    vi.spyOn(URL, 'createObjectURL').mockImplementation(create);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
    const anchor = { href: '', download: '', click: vi.fn() };
    vi.stubGlobal('document', { createElement: vi.fn(() => anchor) });

    downloadReport({ side: 1, setup: { seed: 4242 } } as unknown as DesyncReport);

    expect(create).toHaveBeenCalledTimes(1);
    expect(anchor.href).toBe('blob:fake');
    expect(anchor.download).toBe('tte-desync-4242-side1.json');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(9_999);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledWith('blob:fake');
  });
});
