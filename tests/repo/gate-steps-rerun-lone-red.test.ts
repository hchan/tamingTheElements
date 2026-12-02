import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const spawnSync = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', async (orig) => ({ ...(await orig<typeof import('node:child_process')>()), spawnSync }));

import { rerunLoneRed } from '../../tools/ci/gate-steps';

const cwd = join(process.cwd(), '.scratch', 'gate-steps-rerun-lone-red-test', 'cwd');
const red = (...files: string[]): string => files.map((f) => ` FAIL  ${f} > suite > case`).join('\n');
const A = 'tests/repo/a.test.ts';

let logs: string[];
const log = (s: string): void => { logs.push(s); };
const flakyLog = (): string => { try { return readFileSync(join(cwd, '.scratch', 'gate-flaky.log'), 'utf8'); } catch { return ''; } };

beforeEach(() => {
  vi.stubEnv('TTE_GATE_NO_RERUN', '');
  spawnSync.mockReset();
  logs = [];
  rmSync(cwd, { recursive: true, force: true });
  mkdirSync(cwd, { recursive: true });
});

describe('rerunLoneRed', () => {
  it('reports a red that passes on rerun as flaky, never as silent green', () => {
    spawnSync.mockReturnValue({ status: 0 });
    expect(rerunLoneRed(cwd, 'test', 1, red(A), log)).toEqual([A]);
    expect(spawnSync).toHaveBeenCalledTimes(1);
    expect(spawnSync.mock.calls[0]?.[1]).toContain(A);
    expect(logs.some((l) => l.startsWith('FLAKY (passed on rerun)') && l.includes(A))).toBe(true);
    expect(flakyLog()).toContain(A);
  });
  it('keeps a red that fails again as red', () => {
    spawnSync.mockReturnValue({ status: 1 });
    expect(rerunLoneRed(cwd, 'test', 1, red(A), log)).toBeNull();
    expect(spawnSync).toHaveBeenCalledTimes(1);
    expect(logs.some((l) => l.includes('FLAKY'))).toBe(false);
    expect(flakyLog()).toBe('');
  });
  it('does not rerun when too many files are red (3+)', () => {
    expect(rerunLoneRed(cwd, 'test', 1, red(A, 'tests/repo/b.test.ts', 'tests/repo/c.test.ts'), log)).toBeNull();
    expect(spawnSync).not.toHaveBeenCalled();
    expect(logs).toEqual([]);
  });
  it('does not rerun with zero reds, other steps, a kill or a passing code', () => {
    expect(rerunLoneRed(cwd, 'test', 1, 'all quiet', log)).toBeNull();
    expect(rerunLoneRed(cwd, 'lint', 1, red(A), log)).toBeNull();
    expect(rerunLoneRed(cwd, 'test', 143, red(A), log)).toBeNull();
    expect(rerunLoneRed(cwd, 'test', 0, red(A), log)).toBeNull();
    expect(spawnSync).not.toHaveBeenCalled();
  });
});
