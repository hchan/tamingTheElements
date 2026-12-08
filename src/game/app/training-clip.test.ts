import { describe, expect, it, vi } from 'vitest';
import type { Command } from '../../core';
import { createClipController } from './training-clip';

const cmd = [0, 0] as unknown as Command;

describe('clip controller late session handover', () => {
  it('pushes a clip recorded before the session loaded once flush runs', () => {
    const setClip = vi.fn();
    const setMode = vi.fn();
    const live: { session?: { setClip: typeof setClip; setMode: typeof setMode } } = {};
    const c = createClipController({
      showSlot: () => undefined,
      chosenMode: () => 'playback',
      session: () => live.session,
    });
    c.request('record');
    c.sample(cmd);
    c.sample(cmd);
    c.request('stop');
    expect(setClip).not.toHaveBeenCalled();
    live.session = { setClip, setMode };
    c.flush();
    expect(setClip).toHaveBeenCalledTimes(1);
    expect(setClip.mock.calls[0]?.[0]).toHaveLength(2);
    expect(setMode).toHaveBeenCalledWith('playback');
  });
});
