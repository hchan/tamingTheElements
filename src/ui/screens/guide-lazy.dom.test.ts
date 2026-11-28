// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { Screen } from './screen';

const inner = vi.hoisted(() => ({ mount: vi.fn(), unmount: vi.fn() }));
vi.mock('./guide', () => ({ guideContent: (): Screen => inner }));

import { guideScreen } from './guide-lazy';

const flush = async (): Promise<void> => {
  await new Promise<void>((r) => setTimeout(r, 0));
};

describe('guideScreen (lazy shell)', () => {
  it('mounts the guide content into the container once the chunk has loaded', async () => {
    inner.mount.mockClear();
    const host = document.createElement('div');
    const s = guideScreen();
    s.mount(host);
    expect(inner.mount).not.toHaveBeenCalled();
    await flush();
    expect(inner.mount).toHaveBeenCalledExactlyOnceWith(host);
  });

  it('unmount forwards to the loaded screen', async () => {
    inner.unmount.mockClear();
    const s = guideScreen();
    s.mount(document.createElement('div'));
    await flush();
    s.unmount();
    expect(inner.unmount).toHaveBeenCalledOnce();
  });

  it('unmounting before the load finishes cancels the mount', async () => {
    inner.mount.mockClear();
    inner.unmount.mockClear();
    const s = guideScreen();
    s.mount(document.createElement('div'));
    s.unmount();
    await flush();
    expect(inner.mount).not.toHaveBeenCalled();
    expect(inner.unmount).not.toHaveBeenCalled();
  });
});
