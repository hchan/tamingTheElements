import { describe, expect, it, vi } from 'vitest';
import { entry, gateFastArgsExit } from '../../tools/ci/gate-fast-entry';
import { shouldSkipBuilder, skipVerdict } from '../../tools/ci/gate-fast';

describe('gate:fast builder skip happens before any cpu-slot wait', () => {
  it('skip: exit 3, NOT VERIFIED line, slot acquirer never called', async () => {
    const runSlotted = vi.fn(() => Promise.resolve(0));
    const log = vi.fn();
    expect(await entry([], { skip: () => true, log, runSlotted })).toBe(3);
    expect(log).toHaveBeenCalledWith(skipVerdict().line);
    expect(log.mock.calls[0]?.[0]).toContain('NOT VERIFIED');
    expect(runSlotted).not.toHaveBeenCalled();
  });
  it('no skip: the slotted run happens and its code is returned', async () => {
    const runSlotted = vi.fn(() => Promise.resolve(1));
    expect(await entry(['--x'], { skip: () => false, log: vi.fn(), runSlotted })).toBe(1);
    expect(runSlotted).toHaveBeenCalledWith(['--x']);
  });
  it('shouldSkipBuilder: only a linked builder worktree with no-laptop-gates on', () => {
    const b = '/r/.claude/worktrees/x';
    expect(shouldSkipBuilder({ linked: true, root: b, noLaptopGates: () => true })).toBe(true);
    expect(shouldSkipBuilder({ linked: true, root: b, noLaptopGates: () => false })).toBe(false);
    expect(shouldSkipBuilder({ linked: false, root: b, noLaptopGates: () => true })).toBe(false);
    expect(shouldSkipBuilder({ linked: true, root: '/r/.scratch/nightly-wt', noLaptopGates: () => true })).toBe(false);
  });
});

describe('gate:fast entry rejects unknown flags before skip or slot', () => {
  it('accepts the flags gate-fast.ts reads', () => {
    expect(gateFastArgsExit(['--base', 'abc1234', '--force', '--pc', '--mac'])).toBeUndefined();
    expect(gateFastArgsExit(['--base=abc1234'])).toBeUndefined();
    expect(gateFastArgsExit([])).toBeUndefined();
  });
  it('rejects a typo flag with exit 2 and a usage line on stderr', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(gateFastArgsExit(['--forse'])).toBe(2);
    expect(err.mock.calls.join('\n')).toContain('usage: tsx tools/ci/gate-fast-entry.ts');
    err.mockRestore();
  });
});
