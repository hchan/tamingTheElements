import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attributionLine, callerOf, recordCancel, UNATTRIBUTED } from '../../tools/gpu-queue/cancel-attribution';
import { withCancelAttribution } from '../../tools/ci/nightly-e2e';
import { notRunStatus } from '../../tools/ci/nightly-status';

const dir = (): string => {
  mkdirSync('.scratch', { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'cancel-attr-'));
};
const RAW = 'raw-20261216-060845-full-400e87';

describe('pc job cancel attribution', () => {
  it('records caller, reason, job id and time, and prints the newest line for a job', () => {
    const d = dir();
    recordCancel(d, { at: '2026-12-16T07:47:30Z', caller: 'a', reason: 'first', rawId: RAW });
    recordCancel(d, { at: '2026-12-16T07:47:31Z', caller: 'pc-gate.ts (owner x, pid 1)', reason: 'pc-gate supersede', rawId: RAW });
    expect(attributionLine(d, RAW)).toBe(`cancelled by pc-gate.ts (owner x, pid 1) at 2026-12-16T07:47:31Z: pc-gate supersede (job ${RAW})`);
    expect(attributionLine(d, 'raw-other')).toBeUndefined();
  });

  it('names the caller from TTE_CANCEL_CALLER or the entry script', () => {
    expect(callerOf({ TTE_CANCEL_CALLER: 'redmain-fix' }, '/x/y.ts', 'o', 1)).toBe('redmain-fix');
    expect(callerOf({}, '/x/jobs.ts', 'o', 7)).toBe('jobs.ts (owner o, pid 7)');
  });

  it('a cancelled not-run nightly status carries the attribution, or says none was recorded', () => {
    const d = dir();
    const st = notRunStatus('abc', '2026-12-16T06:08:45Z', '2026-12-16T07:47:37Z', 130, 'cancelled', RAW);
    expect(withCancelAttribution(st, d).reason).toBe(`cancelled; ${UNATTRIBUTED}`);
    recordCancel(d, { at: 't', caller: 'gpu:cancel', reason: 'gpu:cancel', rawId: RAW });
    expect(withCancelAttribution(st, d).reason).toContain('cancelled by gpu:cancel at t');
    expect(withCancelAttribution({ ...st, exit: 1 }, d).reason).toBe('cancelled');
  });

  it('every cancel path goes through a recording call', () => {
    const client = readFileSync('tools/gpu-queue/client.ts', 'utf8');
    expect(client).toMatch(/cancelRaw: \(rawId, reason\)[\s\S]{0,300}recordCancel/);
    expect(readFileSync('tools/gpu-queue/jobs.ts', 'utf8').match(/recordCancel\(/g)?.length).toBe(2);
  });
});
