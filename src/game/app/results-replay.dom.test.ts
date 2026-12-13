// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import { DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';

const downloadReplay = vi.fn<(r: ReplayFile) => Promise<void> | void>();
vi.mock('./download', () => ({ downloadReplay: (r: ReplayFile): Promise<void> | void => downloadReplay(r) }));

import { replayButtons } from './results-replay';

describe('replayButtons', () => {
  beforeEach(() => downloadReplay.mockReset().mockResolvedValue(undefined));

  it('returns watch and download buttons with their ids', () => {
    const [watch, dl] = replayButtons({} as ReplayFile, () => {});
    expect(watch?.id).toBe('watchReplay');
    expect(dl?.id).toBe(DOWNLOAD_REPLAY_ID);
  });

  it('watch click calls watch only', () => {
    const watch = vi.fn();
    const [w] = replayButtons({} as ReplayFile, watch);
    w?.click();
    expect(watch).toHaveBeenCalledTimes(1);
    expect(downloadReplay).not.toHaveBeenCalled();
  });

  it('download click calls downloadReplay with the replay only', () => {
    const watch = vi.fn();
    const replay = { tag: 'r' } as unknown as ReplayFile;
    const [, d] = replayButtons(replay, watch);
    d?.click();
    expect(downloadReplay).toHaveBeenCalledWith(replay);
    expect(watch).not.toHaveBeenCalled();
  });

  it('a rejected download is swallowed (vitest fails on unhandled rejections) and announced through role=status', async () => {
    downloadReplay.mockRejectedValueOnce(new Error('chunk failed'));
    const [, d, status] = replayButtons({} as ReplayFile, () => {});
    expect(status?.id).toBe('downloadReplayStatus');
    expect(status?.getAttribute('role')).toBe('status');
    d?.click();
    await new Promise((r) => setTimeout(r, 10));
    expect(status?.textContent).toBe('Download failed. Try again.');
    expect(d?.textContent).toBe('Download replay');
    d?.click();
    expect(status?.textContent).toBe('');
  });
});
