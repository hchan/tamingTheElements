import { describe, it, expect, vi } from 'vitest';
import { loadArenaPan } from './arena-pan-load';

// One failed chunk: the module factory throws, so its dynamic import() rejects.
vi.mock('../fx/arena-pan', () => {
  throw new Error('chunk load failed');
});

interface Proc {
  on: (e: string, f: (x: unknown) => void) => void;
  off: (e: string, f: (x: unknown) => void) => void;
}
const proc = (globalThis as unknown as { process: Proc }).process;

describe('loadArenaPan with a failing chunk', () => {
  it('raises no unhandled rejection, warns once and never mounts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown): void => void unhandled.push(e);
    proc.on('unhandledRejection', onUnhandled);
    const mount = vi.fn();
    loadArenaPan(mount);
    await new Promise((r) => setTimeout(r, 100));
    proc.off('unhandledRejection', onUnhandled);
    expect(unhandled).toEqual([]);
    expect(mount).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
