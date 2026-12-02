/** readRetryState / writeRetryState (tools/ci/nightly-precheck-retry.ts): the counter file behind the 00:15/01:15 precheck retries. State lives under the worktree .scratch/ only. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readRetryState, writeRetryState, type RetryState } from '../../tools/ci/nightly-precheck-retry';

const dir = join(process.cwd(), '.scratch', 'nightly-precheck-retry-state-test', 'state');
const file = join(dir, 'nightly-precheck-retry.json');
const sample: RetryState = { failedSha: 'abc1234', count: 1, lastStartMs: 1_700_000_000_000 };

beforeEach(() => {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('retry state file', () => {
  it('round-trips a written state', () => {
    writeRetryState(dir, sample);
    expect(readRetryState(dir)).toEqual(sample);
  });

  it('returns undefined (the default) when the file is missing', () => {
    expect(readRetryState(dir)).toBeUndefined();
  });

  it('a later write replaces the earlier one', () => {
    writeRetryState(dir, sample);
    writeRetryState(dir, { ...sample, count: 2 });
    expect(readRetryState(dir)?.count).toBe(2);
  });

  // Pinned: corrupt input reads as undefined, the same as "no state". submitRetryOn then treats the count as 0, so a torn file silently
  // resets the retry cap (PRECHECK_RETRY_MAX); only the 02:00 stop hour and the 6 h age limit still bound it. See the filed idea.
  it('a torn file reads as undefined without throwing', () => {
    writeFileSync(file, '{"failedSha":"abc1234","count":1,"last');
    expect(readRetryState(dir)).toBeUndefined();
  });

  it('an empty file reads as undefined without throwing', () => {
    writeFileSync(file, '');
    expect(readRetryState(dir)).toBeUndefined();
  });

  it('wrong field types read as undefined', () => {
    writeFileSync(file, JSON.stringify({ failedSha: 'abc', count: '2', lastStartMs: 1 }));
    expect(readRetryState(dir)).toBeUndefined();
    writeFileSync(file, 'null');
    expect(readRetryState(dir)).toBeUndefined();
  });
});

describe('corrupt state is logged', () => {
  let written: string[] = [];
  beforeEach(() => {
    written = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const lines = (): string[] => written.filter((l) => l.startsWith('nightly-precheck-retry:'));

  it('a missing file logs nothing', () => {
    expect(readRetryState(dir)).toBeUndefined();
    expect(lines()).toEqual([]);
  });

  it('a valid file logs nothing', () => {
    writeRetryState(dir, sample);
    readRetryState(dir);
    expect(lines()).toEqual([]);
  });

  it.each([
    ['torn', '{"failedSha":"abc1234","count":1,"last'],
    ['empty', ''],
    ['mistyped', JSON.stringify({ failedSha: 'abc', count: '2', lastStartMs: 1 })],
    ['null', 'null'],
  ])('a %s file logs one corrupt line and still returns undefined', (_n, body) => {
    writeFileSync(file, body);
    expect(readRetryState(dir)).toBeUndefined();
    const l = lines();
    expect(l).toHaveLength(1);
    expect(l[0]).toContain(`nightly-precheck-retry: corrupt retry state at ${file}: `);
  });
});
