import { describe, expect, it } from 'vitest';
import { parseQueueLine, queueBranch } from '../../tools/ci/mq-runner-pure';

describe('queueBranch', () => {
  it.each([
    ['feat-x\tsubject', 'feat-x'],
    ['feat-x\tsubj\t--fix', 'feat-x'],
    ['feat-x', 'feat-x'],
    ['', ''],
    ['a b\tc', 'a b'],
    ['\tsubject', ''],
  ])('%j gives %j', (line, want) => {
    expect(queueBranch(line)).toBe(want);
  });

  it.each(['feat-x\tsubject', 'feat-x\tsubj\t--fix', 'feat-x', '', 'a b\tc'])('agrees with parseQueueLine(%j).branch', (line) => {
    expect(queueBranch(line)).toBe(parseQueueLine(line).branch);
  });
});
