// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { characterId } from '@core/index';
import { flushMacrotask } from './flow-kit';

const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
describe('Arcade launch when the arcade-audio chunk fails to load', () => {
  const rejections: unknown[] = [];
  const onReject = (e: unknown): void => { rejections.push(e); };
  afterEach(() => {
    proc.off('unhandledRejection', onReject);
    vi.doUnmock('../audio/arcade-audio');
    vi.doUnmock('../fx/aim-view');
    vi.doUnmock('../fx/arena-pan');
  });

  it('still hands over the view and raises no unhandled rejection', async () => {
    rejections.length = 0;
    proc.on('unhandledRejection', onReject);
    vi.resetModules();
    vi.doMock('../audio/arcade-audio', () => { throw new Error('chunk gone'); });
    vi.doMock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
    vi.doMock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
    const { arcadeLaunch } = await import('./arcade-setup');
    const onView = vi.fn();
    const launch = arcadeLaunch({ player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' }, 12, {
      record: false,
      replays: { add: () => Promise.resolve() },
      onResult: () => undefined,
      onView,
    });
    const arena = { audio: {} } as never;
    const view = { arcade: () => undefined } as never;
    launch.arcadeView?.(arena, view, 1 as never);
    await vi.waitFor(() => { expect(onView).toHaveBeenCalledWith(view); });
    await flushMacrotask();
    expect(onView).toHaveBeenCalledWith(view);
    expect(rejections).toEqual([]);
  });
});
