import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLedger, readLedgerDetailed, tornText } from '../../tools/ci/pc-run-ledger';

const good = JSON.stringify({ runId: 'a', kind: 'gate', verdict: 'red', code: 1, failing: [], sha: 'abc', finishedAt: 'x' });
let dir = '';
let file = '';
beforeEach(() => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  dir = mkdtempSync(join(process.cwd(), '.scratch', 'torn-'));
  file = join(dir, 'pc-runs.jsonl');
  writeFileSync(file, `${good}\n{"runId":"b","kind":"ga\n{"nope":1}\n`);
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

describe('pc-run-ledger torn lines are visible', () => {
  it('detailed read reports 1-based line numbers of dropped lines', () => {
    const r = readLedgerDetailed(file);
    expect(r.rows.map((x) => x.runId)).toEqual(['a']);
    expect(r.torn).toEqual([2, 3]);
    expect(tornText(file, r.torn)).toContain('2 unparsable ledger line(s)');
  });
  it('readLedger writes a stderr line naming file and line', () => {
    const w = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(readLedger(file)).toHaveLength(1);
    const out = w.mock.calls.map((c) => String(c[0])).join('');
    expect(out).toContain(file);
    expect(out).toContain('line 2');
    expect(out).toContain('line 3');
  });
});
