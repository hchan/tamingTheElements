import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  type PoolLogEntry, REPORT_WINDOW_MS, parseLogArgs, poolLogPath, poolReport, readPoolLog,
} from '../../tools/ci/pool-log-store';
import { scratchDir } from './helpers/scratch-root';

const entry = (o: Partial<PoolLogEntry> = {}): PoolLogEntry => ({
  ts: 1000, slug: 's', toolCalls: 1, files: 1, checks: '', alreadyDone: false, outcome: 'merged', ...o,
});

describe('pool-log-store', () => {
  it('poolLogPath ends in tte-gate/pool-log.jsonl', () => {
    expect(poolLogPath('/x/.git').endsWith(join('tte-gate', 'pool-log.jsonl'))).toBe(true);
  });

  it('readPoolLog on a missing file returns []', () => {
    expect(readPoolLog(scratchDir('pool-log-missing-'))).toEqual([]);
  });

  it('readPoolLog skips corrupt and blank lines and keeps good ones', () => {
    const dir = scratchDir('pool-log-corrupt-');
    mkdirSync(join(dir, 'tte-gate'));
    const a = entry({ slug: 'a' });
    const b = entry({ slug: 'b' });
    writeFileSync(poolLogPath(dir), `${JSON.stringify(a)}\n{not json\n\n   \n${JSON.stringify(b)}\n`);
    expect(readPoolLog(dir)).toEqual([a, b]);
  });

  it('poolReport uses the mean of the two middle values for an even count', () => {
    const r = poolReport([
      entry({ toolCalls: 1, files: 10 }), entry({ toolCalls: 2, files: 20 }),
      entry({ toolCalls: 10, files: 30 }), entry({ toolCalls: 100, files: 40 }),
    ], 2000);
    expect(r.medianToolCalls).toBe(6);
    expect(r.medianFiles).toBe(25);
  });

  it('poolReport includes an entry exactly REPORT_WINDOW_MS old and drops an older one', () => {
    const now = 10 * REPORT_WINDOW_MS;
    expect(poolReport([entry({ ts: now - REPORT_WINDOW_MS })], now).launches).toBe(1);
    expect(poolReport([entry({ ts: now - REPORT_WINDOW_MS - 1 })], now).launches).toBe(0);
  });

  it('poolReport counts duplicates and gives dupRate 0 for an empty window', () => {
    expect(poolReport([], 5)).toEqual({ launches: 0, duplicates: 0, dupRate: 0, medianToolCalls: 0, medianFiles: 0 });
    const r = poolReport([entry({ alreadyDone: true }), entry({ outcome: 'dup' }), entry()], 2000);
    expect(r.duplicates).toBe(2);
    expect(r.dupRate).toBe(0.67);
  });

  it('parseLogArgs parses a valid line', () => {
    expect(parseLogArgs(['my-slug', '--tool-calls', '5', '--files', '2', '--checks', 'a,b', '--already-done', 'y'], 7))
      .toEqual({ ts: 7, slug: 'my-slug', toolCalls: 5, files: 2, checks: 'a,b', alreadyDone: true, outcome: 'merged' });
  });

  it('parseLogArgs rejects an unknown flag, a second positional, a bad slug and --checks with no value', () => {
    expect(parseLogArgs(['s', '--bogus'], 1)).toBeUndefined();
    expect(parseLogArgs(['s', 'second'], 1)).toBeUndefined();
    expect(parseLogArgs(['a/b'], 1)).toBeUndefined();
    expect(parseLogArgs(['s', '--checks'], 1)).toBeUndefined();
  });
});
