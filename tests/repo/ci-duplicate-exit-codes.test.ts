import { describe, expect, it } from 'vitest';
import { EXIT_QUEUE_LOCKED } from '../../tools/ci/auto-queue-chain-pure';
import { EXIT_NO_RUNNER as RETRY_NO_RUNNER } from '../../tools/ci/e2e-retry';
import { EXIT_MERGE_LOCKED, RC_TABLE } from '../../tools/ci/mq-rc';
import { EXIT_NO_RUNNER as DECIDE_NO_RUNNER } from '../../tools/ci/pc-decide';

describe('exit codes typed in two CI files stay equal', () => {
  it('EXIT_QUEUE_LOCKED matches EXIT_MERGE_LOCKED and its RC_TABLE row', () => {
    expect(EXIT_QUEUE_LOCKED).toBe(EXIT_MERGE_LOCKED);
    const row = RC_TABLE.find((e) => e.name === 'EXIT_MERGE_LOCKED');
    expect(row?.code).toBe(EXIT_QUEUE_LOCKED);
    expect(row?.meaning).toBe('merge lock held');
  });

  it('e2e-retry EXIT_NO_RUNNER matches pc-decide EXIT_NO_RUNNER', () => {
    expect(RETRY_NO_RUNNER).toBe(DECIDE_NO_RUNNER);
  });
});
