import { describe, expect, it } from 'vitest';
import { formatQueue, readQueue } from '../../tools/ci/pc-probe-queue';

describe('pc:probe router queue clause', () => {
  it('reports busy with queued count and holder', () => {
    const s = { 'cpu-short': { running: [], queued: [] }, 'cpu-full': { running: [{ owner: 'wt-abc' }], queued: [{}, {}] } };
    expect(formatQueue(s)).toBe('router queue busy (2 queued, holder wt-abc)');
  });
  it('reports idle when nothing runs or waits', () => {
    expect(formatQueue({ 'cpu-full': { running: [], queued: [] } })).toBe('router queue idle');
  });
  it('is empty when the queue is unreadable or has no cpu lanes', async () => {
    expect(formatQueue(undefined)).toBe('');
    expect(formatQueue({ gpu: { running: [{ owner: 'x' }] } })).toBe('');
    expect(await readQueue({ laneStatus: () => Promise.reject(new Error('ssh')) })).toBeUndefined();
  });

  it('gives up on a queue read that never answers (pc:probe must not hang)', async () => {
    const never = new Promise<never>(() => undefined);
    expect(await readQueue({ laneStatus: () => never }, 30)).toBeUndefined();
  });
});
