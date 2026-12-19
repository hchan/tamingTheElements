import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acquireSlot, isPcOnlyCheckBuilder, main } from '../../tools/ci/cpu-slot';
import * as cancelMod from '../../tools/ci/cpu-slot-cancel';
import { acquireLock, makeOwner } from '../../tools/ci/gate-locks';
import { scratchRoot } from './helpers/scratch-root';

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'cpu-slot-pconly-')); vi.spyOn(cancelMod, 'makeCancelProbe').mockReturnValue(() => undefined); });
afterEach(() => { vi.restoreAllMocks(); rmSync(root, { recursive: true, force: true }); });

const envFor = (fb: string): Record<string, string> => ({ TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: fb });
const cmd = (...extra: string[]): string[] => ['--', process.execPath, '-e', 'process.exit(0)', ...extra];

describe('cpu-slot with --pc-only', () => {
  it('a slot-wait timeout exits 75 for --pc-only too: no fallback, no pass line', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((c) => { out.push(String(c)); return true; });
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    expect(await main(cmd('--pc-only'), envFor(process.execPath + ' -e 0'))).toBe(75);
    expect(out.join('')).toBe('');
  });

  it('check-builder.ts --pc-only takes no slot: runs at once while every slot is held', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const c = ['--', process.execPath, '-e', 'process.exit(0)', 'tools/ci/check-builder.ts', '--pc-only'];
    expect(await main(c, envFor(''))).toBe(0);
  });

  it('check-builder.ts without --pc-only still waits and exits 75 on timeout', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const c = ['--', process.execPath, '-e', 'process.exit(0)', 'tools/ci/check-builder.ts'];
    expect(await main(c, envFor(''))).toBe(75);
  });

  it('isPcOnlyCheckBuilder needs both check-builder.ts and --pc-only', () => {
    expect(isPcOnlyCheckBuilder(['tsx', 'tools/ci/check-builder.ts', '--pc-only'])).toBe(true);
    expect(isPcOnlyCheckBuilder(['tsx', 'tools/ci/check-builder.ts'])).toBe(false);
    expect(isPcOnlyCheckBuilder(['tsx', 'tools/ci/gate.ts', '--pc-only'])).toBe(false);
  });

  it('the wait timeout is real: not hit at 0 s, hit (undefined, so exit 75 upstream) only once timeoutMs has elapsed', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    let t = 0;
    const slept: number[] = [];
    const r = await acquireSlot({ root, slots: 1, pollMs: 10, timeoutMs: 1000, load: () => 0, cap: 100000, now: () => t, sleep: (ms) => { slept.push(t); t += ms; return Promise.resolve(); } }, 'x');
    expect(r).toBeUndefined();
    expect(slept.length).toBeGreaterThan(50);
    expect(slept[0]).toBe(0);
    expect(t).toBeGreaterThanOrEqual(1000);
  });
});
