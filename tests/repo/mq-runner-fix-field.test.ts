import { describe, expect, it } from 'vitest';
import { FIX_FIELD, mergeQueueArgs, parseQueueLine, queueLine } from '../../tools/ci/mq-runner-pure';

describe('FIX_FIELD round trip', () => {
  it('is the --fix flag', () => {
    expect(FIX_FIELD).toBe('--fix');
  });

  it('queueLine then parseQueueLine keeps a tab in the subject (fix row)', () => {
    expect(parseQueueLine(queueLine('b', 's\tt', true).trimEnd())).toEqual({ branch: 'b', subject: 's\tt', fix: true });
  });

  it('queueLine then parseQueueLine for a non-fix row', () => {
    expect(parseQueueLine(queueLine('b', 's\tt', false).trimEnd())).toEqual({ branch: 'b', subject: 's\tt', fix: false });
  });

  it('mergeQueueArgs adds --fix only for fix rows', () => {
    expect(mergeQueueArgs({ branch: 'b', subject: 's', fix: true })).toEqual(['pnpm', 'merge:queue', '--fix', 'b', 's']);
    expect(mergeQueueArgs({ branch: 'b', subject: 's', fix: false })).toEqual(['pnpm', 'merge:queue', 'b', 's']);
  });
});
