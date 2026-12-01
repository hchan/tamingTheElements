import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rule = readFileSync('.claude/rules/coordinator-loop.md', 'utf8');
const rule1 = /^1\. .*$/m.exec(rule)?.[0] ?? '';

describe('coordinator tick acks pc runs', () => {
  it('rule 1 calls unseen --ack after coord:show', () => {
    const show = rule1.indexOf('pnpm coord:show');
    const ack = rule1.indexOf('tsx tools/ci/pc-run-ledger.ts unseen --ack');
    expect(show).toBeGreaterThan(-1);
    expect(ack).toBeGreaterThan(show);
  });
});
