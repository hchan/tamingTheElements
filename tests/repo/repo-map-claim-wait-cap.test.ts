import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WAIT_CAP_MS } from '../../tools/ci/pool-claim-wait';

describe('REPO-MAP pool-claim-wait cap', () => {
  it('quotes WAIT_CAP_MS in minutes', () => {
    const line = readFileSync('docs/REPO-MAP.md', 'utf8').split('\n').find((l) => l.includes('tools/ci/pool-claim-wait.ts'));
    expect(line).toBeDefined();
    const m = /(\d+) min cap/.exec(line ?? '');
    expect(m).not.toBeNull();
    expect(Number(m?.[1]) * 60_000).toBe(WAIT_CAP_MS);
  });
});
