import { describe, expect, it } from 'vitest';
import { checkPcDown, pcDownVerdict, PC_DOWN_LINE, type DownDeps } from '../../tools/ci/gate-pc-down';
import type { PcView } from '../../tools/ci/pc-decide';

const up: PcView = { state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false };
const down: PcView = { state: 'down', why: 'unreachable' };

describe('gate-pc-down', () => {
  it('down maps to exit 94 and the one-line message', () => {
    expect(pcDownVerdict(down)).toEqual({ code: 94, line: PC_DOWN_LINE });
    expect(PC_DOWN_LINE).toBe('PC down (unreachable): not running; do not fall back to the Mac (owner rule); retry later');
  });
  it('up, busy, broken and unknown carry on', () => {
    expect(pcDownVerdict(up)).toBeUndefined();
    expect(pcDownVerdict({ ...up, state: 'busy', why: 'load' })).toBeUndefined();
    expect(pcDownVerdict({ state: 'broken', why: 'disk' })).toBeUndefined();
    expect(pcDownVerdict(undefined)).toBeUndefined();
  });
  it('a cached down answer never probes', async () => {
    let probed = 0;
    const d: DownDeps = { cached: () => down, fresh: () => { probed++; return Promise.resolve(up); } };
    expect((await checkPcDown(d))?.code).toBe(94);
    expect(probed).toBe(0);
  });
  it('a cache miss probes once; a fresh down stops, a fresh up goes on', async () => {
    let probed = 0;
    const mk = (v: PcView): DownDeps => ({ cached: () => undefined, fresh: () => { probed++; return Promise.resolve(v); } });
    expect((await checkPcDown(mk(down)))?.code).toBe(94);
    expect(await checkPcDown(mk(up))).toBeUndefined();
    expect(probed).toBe(2);
  });
  it('a throwing probe does not block the gate', async () => {
    const d: DownDeps = { cached: () => undefined, fresh: () => Promise.reject(new Error('x')) };
    expect(await checkPcDown(d)).toBeUndefined();
  });
  it('the line names no host or address', () => {
    expect(PC_DOWN_LINE).not.toMatch(/\d+\.\d+\.\d+\.\d+|ssh|@/);
  });
});
