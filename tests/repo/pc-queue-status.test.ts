import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { holderOf, queueLine, recordQueueStatus, QUEUE_STATUS_FILE } from '../../tools/ci/pc-queue-status';

const tmp = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'qs-'));
};

describe('pc-queue-status', () => {
  it('writes position, holder, submittedAt and job to .scratch/pc-queue-status.json', async () => {
    const cwd = tmp();
    const st = await recordQueueStatus(
      cwd,
      { ahead: () => Promise.resolve(2), laneStatus: () => Promise.resolve({ 'cpu-short': { running: [{ owner: 'agent-x' }] } }) },
      'raw-1',
      'cpu-short',
      new Date('2026-12-17T10:00:00Z'),
    );
    expect(st).toEqual({ position: 3, holder: 'agent-x', submittedAt: '2026-12-17T10:00:00.000Z', job: 'raw-1' });
    expect(JSON.parse(readFileSync(join(cwd, QUEUE_STATUS_FILE), 'utf8'))).toEqual(st);
    expect(queueLine(st as NonNullable<typeof st>)).toBe('PC queue position 3 (holder agent-x), job raw-1');
  });
  it('is position 1 with holder none on an idle lane, and survives failing queries', async () => {
    expect(holderOf({}, 'cpu-full')).toBe('none');
    const cwd = tmp();
    const st = await recordQueueStatus(cwd, { ahead: () => Promise.reject(new Error('x')) }, 'j', 'cpu-full');
    expect(st?.position).toBe(1);
    expect(existsSync(join(cwd, QUEUE_STATUS_FILE))).toBe(true);
  });
});
