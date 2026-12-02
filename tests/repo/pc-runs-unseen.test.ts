import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { showCoord } from '../../tools/ci/coord-state';
import type { PcRun } from '../../tools/ci/pc-run';
import { ledgerPath, unseenAck, upsert } from '../../tools/ci/pc-run-ledger';

const run = (id: string): PcRun => ({
  runId: id, kind: 'gate', sha: 'abcdef123', lastGreenSha: null, suspect: { from: null, to: 'abcdef123', count: 0 }, machine: 'pc',
  verdict: 'red', code: 1, failing: ['a.spec.ts:1'], logPath: null, stage: null, next: 'none', finishedAt: '2026-11-30T00:00:00Z',
});
const section = (s: string): string => /== pc runs ==\n([\s\S]*?)\n\n== /.exec(s)?.[1] ?? 'MISSING';

let common = '';
beforeEach(() => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  common = mkdtempSync(join(process.cwd(), '.scratch', 'unseen-'));
});
afterEach(() => { rmSync(common, { recursive: true, force: true }); });

describe('coord:show pc runs and unseen --ack', () => {
  it('lists both unseen rows, ack empties the section, a second ack prints nothing', () => {
    const file = ledgerPath(common);
    upsert(file, run('r1'));
    upsert(file, run('r2'));
    const none = join(common, 'none.json');
    const before = section(showCoord(common, Date.now(), none, () => '(none)'));
    expect(before).toContain('r1');
    expect(before).toContain('r2');
    expect(unseenAck(file, true, '2026-11-30T01:00:00Z')).toHaveLength(2);
    expect(section(showCoord(common, Date.now(), none, () => '(none)'))).toBe('(none)');
    expect(unseenAck(file, true, '2026-11-30T02:00:00Z')).toHaveLength(0);
  });
  it('without ack the rows stay unseen', () => {
    const file = ledgerPath(common);
    upsert(file, run('r1'));
    expect(unseenAck(file, false, 'x')).toHaveLength(1);
    expect(unseenAck(file, false, 'x')).toHaveLength(1);
  });
});
