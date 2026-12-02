import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main, pcOnlyFallbackRed } from '../../tools/ci/cpu-slot';
import * as cancelMod from '../../tools/ci/cpu-slot-cancel';
import { acquireLock, makeOwner } from '../../tools/ci/gate-locks';

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'cpu-slot-pconly-')); vi.spyOn(cancelMod, 'makeCancelProbe').mockReturnValue(() => undefined); });
afterEach(() => { vi.restoreAllMocks(); rmSync(root, { recursive: true, force: true }); });

const envFor = (fb: string): Record<string, string> => ({ TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: fb });
const cmd = (...extra: string[]): string[] => ['--', process.execPath, '-e', 'process.exit(0)', ...extra];

describe('cpu-slot with --pc-only', () => {
  it('pcOnlyFallbackRed names the reason only for --pc-only commands', () => {
    expect(pcOnlyFallbackRed(['x', '--pc-only'])).toMatch(/^RED .*pc-only requested but ran cpu-fallback: /);
    expect(pcOnlyFallbackRed(['x'])).toBeNull();
  });

  it('a slot-wait timeout with --pc-only exits 94 with a RED line, even when the fallback would pass', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((c) => { out.push(String(c)); return true; });
    expect(await main(cmd('--pc-only'), envFor(process.execPath + ' -e 0'))).toBe(94);
    expect(out.join('')).toContain('pc-only requested but ran cpu-fallback');
    expect(out.join('')).not.toContain('NOT a full gate:commit');
  });

  it('without --pc-only the fallback behaviour is unchanged', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const out: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((c) => { out.push(String(c)); return true; });
    expect(await main(cmd(), envFor(process.execPath + ' -e 0'))).toBe(0);
    expect(out.join('')).toContain('NOT a full gate:commit');
  });
});
