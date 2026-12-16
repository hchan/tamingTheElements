import { describe, expect, it } from 'vitest';
import { detectVitestHang, HANG_IDLE_SEC } from '../../tools/ci/vitest-hang-detect';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';

const files = (n: number): string => Array.from({ length: n }, (_, i) => ` ✓ |repo| tests/repo/f${String(i)}.test.ts (3 tests) 12ms`).join('\n');
const summary = '\n Test Files  30 passed (30)\n      Tests  90 passed (90)\n   Duration  499s\n';

describe('detectVitestHang', () => {
  it('flags a log that ends on a test file line with no summary after the idle window', () => {
    const v = detectVitestHang(files(30), HANG_IDLE_SEC);
    expect(v.hang).toBe(true);
    if (v.hang) expect(v.reason).toContain('vitest teardown hang');
    if (v.hang) expect(v.lastFile).toBe('tests/repo/f29.test.ts');
  });
  it('is not a hang before the idle window', () => { expect(detectVitestHang(files(30), HANG_IDLE_SEC - 1).hang).toBe(false); });
  it('is not a hang once the Test Files summary printed', () => { expect(detectVitestHang(files(30) + summary, 600).hang).toBe(false); });
  it('flags the forks-worker terminate warning after a summary-less run', () => {
    const log = files(30) + '\n[vitest-pool]: Timeout terminating forks worker for test files tests/repo/browser-slot.test.ts\n';
    expect(detectVitestHang(log, 300).hang).toBe(true);
  });
  it('ignores a short run (a slow single file)', () => { expect(detectVitestHang(files(3), 600).hang).toBe(false); });
  it('only the vitest run after the last summary counts', () => { expect(detectVitestHang(files(30) + summary + 'building...\n', 600).hang).toBe(false); });
});

describe('pc-job watchdog wiring', () => {
  const spec: JobSpec = {
    id: '20261130-120000-unit-hang',
    lane: 'unit',
    source: { sha: 'a'.repeat(40), ref: 'refs/tte-remote/x', sha256: 'b'.repeat(64), bundle: 'src.bundle' },
    command: [],
    env: {},
    fetch: [],
    preflight: false,
    kind: 'gate',
  };
  it('a gate job runs the hang watchdog and maps its kill to exit 125, leaving hardSec alone', () => {
    const { jobSh } = renderJob(spec);
    expect(jobSh).toContain('vitest-hang-watchdog.ts');
    expect(jobSh).toContain('killed-hang');
    expect(jobSh).toContain('rc=125');
    expect(jobSh).toContain('timeout -k 30 1500 ');
  });
  it('an e2e job has no watchdog', () => {
    expect(renderJob({ ...spec, lane: 'short', kind: undefined, command: ['corepack', 'pnpm', 'e2e'] }).jobSh).not.toContain('vitest-hang-watchdog');
  });
});
