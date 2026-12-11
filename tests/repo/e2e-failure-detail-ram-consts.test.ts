import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PC_RAM_FLOOR_MB, PC_SAMPLER_RAM_MB } from '../../tools/ci/e2e-failure-detail';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');

describe('e2e-failure-detail RAM constants match their sources', () => {
  it('PC_SAMPLER_RAM_MB equals the pc-job.ts sampler threshold', () => {
    const m = /-lt (\d+) \]; then low=/.exec(read('tools/ci/pc-job.ts'));
    expect(m, 'sampler threshold not found in tools/ci/pc-job.ts').not.toBeNull();
    expect(PC_SAMPLER_RAM_MB).toBe(Number(m?.[1]));
  });

  it('PC_RAM_FLOOR_MB equals the ctl.py RAM_FLOOR_MB default', () => {
    const m = /RAM_FLOOR_MB = int\(.*or (\d+)\)/.exec(read('tools/gpu-queue/ctl.py'));
    expect(m, 'RAM_FLOOR_MB default not found in tools/gpu-queue/ctl.py').not.toBeNull();
    expect(PC_RAM_FLOOR_MB).toBe(Number(m?.[1]));
  });

  it('the sampler kill threshold is below the watchdog floor', () => {
    expect(PC_SAMPLER_RAM_MB).toBeLessThan(PC_RAM_FLOOR_MB);
  });
});
