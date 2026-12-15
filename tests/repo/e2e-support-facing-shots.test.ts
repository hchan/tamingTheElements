import { beforeEach, describe, expect, it, vi } from 'vitest';

// No directory is created on disk: node:fs is stubbed before the helper module loads.
const mkdirSync = vi.hoisted(() => vi.fn());
vi.mock('node:fs', () => ({ mkdirSync }));

import { CMD, HEROES, foeOf, shooter, step } from '../e2e/support/facing-shots';

interface FakePage {
  evaluate: ReturnType<typeof vi.fn>;
  screenshot: ReturnType<typeof vi.fn>;
  locator: ReturnType<typeof vi.fn>;
  canvasShot: ReturnType<typeof vi.fn>;
}
const fakePage = (): FakePage => {
  const canvasShot = vi.fn().mockResolvedValue(undefined);
  return {
    evaluate: vi.fn().mockResolvedValue(undefined),
    screenshot: vi.fn().mockResolvedValue(undefined),
    locator: vi.fn().mockReturnValue({ screenshot: canvasShot }),
    canvasShot,
  };
};
const asPage = (p: FakePage): Parameters<typeof step>[0] => p as unknown as Parameters<typeof step>[0];

describe('facing-shots pure helpers', () => {
  beforeEach(() => mkdirSync.mockClear());

  it('foeOf gives brazgor against fiara and fiara otherwise', () => {
    expect(foeOf('fiara')).toBe('brazgor');
    expect(foeOf('brazgor')).toBe('fiara');
    expect(foeOf('treenoc')).toBe('fiara');
  });

  it('step builds the arena.step string, default commands [0, 0]', async () => {
    const p = fakePage();
    await step(asPage(p), 5);
    await step(asPage(p), 3, [CMD.right, CMD.left]);
    expect(p.evaluate.mock.calls[0]).toEqual(['window.__TTE__.arena.step(5, [0, 0])']);
    expect(p.evaluate.mock.calls[1]).toEqual(['window.__TTE__.arena.step(3, [8, 4])']);
  });

  it('CMD bit values match src/core/sim/commands.ts', () => {
    expect(CMD).toEqual({ up: 1, down: 2, left: 4, right: 8, primary: 16, secondary: 32, dash: 2048, super: 8192, run: 65536 });
  });

  it('HEROES has no duplicates', () => {
    expect(new Set(HEROES).size).toBe(HEROES.length);
  });

  it('shooter writes <dir>/<prefix>-<slug>-<name>.png, canvas by default and page on full', async () => {
    const p = fakePage();
    const shot = shooter(asPage(p), 'pre', 'fiara', 'out/dir');
    expect(mkdirSync).toHaveBeenCalledTimes(1);
    const dir = mkdirSync.mock.calls[0]?.[0] as string;
    await shot('a');
    expect(p.locator).toHaveBeenCalledWith('#game canvas');
    expect(p.canvasShot).toHaveBeenCalledWith({ path: `${dir}/pre-fiara-a.png` });
    expect(p.screenshot).not.toHaveBeenCalled();
    await shot('b', true);
    expect(p.screenshot).toHaveBeenCalledWith({ path: `${dir}/pre-fiara-b.png` });
    expect(p.canvasShot).toHaveBeenCalledTimes(1);
  });
});
