// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import { DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';

const downloadReplay = vi.fn<(r: ReplayFile) => void>();
vi.mock('./download', () => ({ downloadReplay: (r: ReplayFile): void => { downloadReplay(r); } }));

import { replayButtons } from './results-replay';

describe('replayButtons', () => {
  beforeEach(() => downloadReplay.mockReset());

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
});
