import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RUNNING_CANCEL_MS, STALE_PENDING_MS, SUPERSEDE_PENDING_MS } from '../../tools/ci/pc-gate-logic';

const read = (f: string): string => readFileSync(resolve(__dirname, '../../docs', f), 'utf8').replace(/\s+/g, ' ');
const min = (ms: number): string => String(ms / 60_000);

describe('PC gate cancel rules are documented', () => {
  it('OPTIMISTIC-CI.md names when a running job may be cancelled', () => {
    const doc = read('OPTIMISTIC-CI.md');
    expect(doc).toContain(`after ${min(SUPERSEDE_PENDING_MS)} min (\`SUPERSEDE_PENDING_MS\`)`);
    expect(doc).toContain(`run ${min(RUNNING_CANCEL_MS)} min (\`RUNNING_CANCEL_MS\`)`);
    expect(doc).toContain(`at ${min(STALE_PENDING_MS)} min (\`STALE_PENDING_MS\`)`);
  });

  it('PROCESS-FLOW.md states the same constants', () => {
    const doc = read('PROCESS-FLOW.md');
    expect(doc).toContain(`\`SUPERSEDE_PENDING_MS\` ${min(SUPERSEDE_PENDING_MS)} min`);
    expect(doc).toContain(`\`STALE_PENDING_MS\` ${min(STALE_PENDING_MS)} min`);
    expect(doc).toContain(`\`RUNNING_CANCEL_MS\` ${min(RUNNING_CANCEL_MS)} min`);
  });
});
