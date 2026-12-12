import { expect, it } from 'vitest';
import { newestJobs, parseArgs } from '../../tools/gpu-queue/jobs';

const rows = ['j1', 'j2', 'j3', 'j4'].map((id) => ({ id }));

it('--newest 2 keeps the two most recent jobs, newest first', () => {
  expect(parseArgs(['list', '--newest', '2']).newest).toBe('2');
  expect(newestJobs(rows, 2).map((r) => r.id)).toEqual(['j4', 'j3']);
  expect(newestJobs(rows, 10)).toHaveLength(4);
});
