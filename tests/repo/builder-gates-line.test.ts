import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { builderGatesLine, collectBuilderLogs, gateState } from '../../tools/ci/builder-gates-line';

describe('builderGatesLine', () => {
  it('classifies rc=0, 1, 75, 94 and no log over a temp dir of worktrees', () => {
    mkdirSync('.scratch', { recursive: true });
    const root = mkdtempSync(join('.scratch', 'gates-'));
    const mk = (n: string, log: string | null): void => {
      mkdirSync(join(root, n, '.scratch'), { recursive: true });
      if (log !== null) writeFileSync(join(root, n, '.scratch', 'resubmit.log'), log);
    };
    mk('a-green', 'run\nrc=0\n');
    mk('b-red', 'run\n  failing: tests/x.test.ts\nrc=1\n');
    mk('c-retry', 'rc=0\nrc=75\n');
    mk('d-down', 'rc=94\n');
    mk('e-running', 'still going\n');
    mk('f-nolog', null);
    const line = builderGatesLine(collectBuilderLogs(root));
    expect(line).toBe('gates: 3 pending, 1 green not queued, 1 red (b-red rc=1 failing: tests/x.test.ts)');
  });
  it('counts a PC lane timeout (rc=95, nothing was tested) as pending, not red', () => {
    expect(gateState('gate not run on the PC (PC busy)\nrc=95\n')).toEqual({ kind: 'pending' });
  });
  it('is null with no logs and tolerates a missing dir', () => {
    expect(builderGatesLine([])).toBeNull();
    expect(collectBuilderLogs('.scratch/does-not-exist')).toEqual([]);
  });
});
