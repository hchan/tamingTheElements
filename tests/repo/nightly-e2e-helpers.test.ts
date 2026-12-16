import { totalmem } from 'node:os';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  COLLECT_CORRUPT_STATUS,
  SUBMIT_TAIL_LINES,
  collectVerdict,
  freeResources,
  historyPath,
  ranOnLine,
  readStatus,
  routerTail,
  statusPath,
  statusProblem,
  tierSpecs,
  writeStatus,
} from '../../tools/ci/nightly-e2e-helpers';
import { pendingStatus } from '../../tools/ci/nightly-status';

/** Fixture dirs live under .scratch (repo rule: no OS temp dir). */
const dirs: string[] = [];
const fixture = (): string => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const d = mkdtempSync(join(resolve('.scratch'), 'tte-nightly-helpers-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('ranOnLine', () => {
  it('returns the trimmed text of the last "e2e ran on:" line', () => {
    expect(ranOnLine('x\ne2e ran on: first\nnoise\ne2e ran on:   second  \n')).toBe('second');
  });
  it('is empty when no line matches (prefix must start the line)', () => {
    expect(ranOnLine('')).toBe('');
    expect(ranOnLine('  e2e ran on: indented\nother')).toBe('');
  });
});

describe('routerTail', () => {
  it('keeps only the last SUBMIT_TAIL_LINES non-empty lines, trimmed at the end', () => {
    const text = Array.from({ length: 30 }, (_, i) => `line ${String(i)}  \n\n`).join('');
    const t = routerTail(text);
    expect(t).toHaveLength(SUBMIT_TAIL_LINES);
    expect(t[0]).toBe('line 10');
    expect(t[t.length - 1]).toBe('line 29');
  });
  it('redacts each line', () => {
    expect(routerTail('connect ops@10.1.2.3 failed')).toEqual(['connect <user>@<addr> failed']);
  });
});

describe('tierSpecs', () => {
  it('is undefined for the full suite', () => {
    expect(tierSpecs('full')).toBeUndefined();
  });
  it('gives disjoint, tests/e2e-prefixed, non-empty important and rest sets', () => {
    const imp = tierSpecs('important') ?? [];
    const rest = tierSpecs('rest') ?? [];
    expect(imp.length).toBeGreaterThan(0);
    expect(rest.length).toBeGreaterThan(0);
    for (const f of [...imp, ...rest]) expect(f).toMatch(/^tests\/e2e\/.+\.spec\.ts$/);
    expect(imp.filter((f) => rest.includes(f))).toEqual([]);
  });
});

describe('collectVerdict', () => {
  it('maps pass and red directly, whatever the exit', () => {
    expect(collectVerdict('pass', 1)).toBe('ok');
    expect(collectVerdict('red', 0)).toBe('red');
  });
  it('maps infra exits to infra-lost', () => {
    for (const e of [3, 92, 93, 124, 255]) expect(collectVerdict('not-run', e)).toBe('infra-lost');
  });
  it('maps null and router-unavailable exits to not-run', () => {
    expect(collectVerdict('pending', null)).toBe('not-run');
    for (const e of [94, 95, 96]) expect(collectVerdict('not-run', e)).toBe('not-run');
  });
});

describe('status IO', () => {
  it('readStatus is undefined for a missing dir, bad JSON and an invalid status', () => {
    const d = fixture();
    expect(readStatus(d)).toBeUndefined();
    writeFileSync(statusPath(d), 'not json{');
    expect(readStatus(d)).toBeUndefined();
    writeFileSync(statusPath(d), '{"schema":2}');
    expect(readStatus(d)).toBeUndefined();
  });

  it('writeStatus then readStatus round-trips and appends one history row per write', () => {
    const d = join(fixture(), 'nested');
    const s = pendingStatus('abc123', 'raw1', '2026-12-15T00:00:00Z');
    writeStatus(d, s);
    expect(readStatus(d)).toEqual(s);
    expect(readFileSync(historyPath(d), 'utf8').split('\n').filter(Boolean)).toHaveLength(1);
    writeStatus(d, s);
    expect(readFileSync(historyPath(d), 'utf8').split('\n').filter(Boolean)).toHaveLength(2);
  });

  it('writeStatus redacts secrets in the stored file', () => {
    const d = fixture();
    writeStatus(d, pendingStatus('abc', 'raw', 'now', 'failed at ops@10.1.2.3'));
    const text = readFileSync(statusPath(d), 'utf8');
    expect(text).not.toContain('10.1.2.3');
    expect(text).toContain('<addr>');
  });

  it('statusProblem: empty when missing or valid, a message otherwise', () => {
    const d = fixture();
    expect(statusProblem(d)).toBe('');
    writeStatus(d, pendingStatus('a', 'b', 'c'));
    expect(statusProblem(d)).toBe('');
    writeFileSync(statusPath(d), '{"schema":2}');
    expect(statusProblem(d)).toBe('not a valid nightly status');
    writeFileSync(statusPath(d), 'oops{');
    expect(statusProblem(d)).not.toBe('');
    expect(statusProblem(d)).not.toBe('not a valid nightly status');
  });

  it('keeps the corrupt-status exit code distinct from 0 and 2', () => {
    expect(COLLECT_CORRUPT_STATUS).toBe(5);
  });
});

describe('freeResources', () => {
  it('reports positive free RAM and disk for the repo', () => {
    const r = freeResources(resolve('.'));
    expect(r.freeRamMb).toBeGreaterThan(0);
    expect(r.freeRamMb).toBeLessThanOrEqual(totalmem() / 1048576);
    expect(r.freeDiskGb).toBeGreaterThan(0);
    expect(r.freeDiskGb).toBeLessThan(1e6);
  });
  it('leaves the disk field out for an unreadable path', () => {
    expect(freeResources(join(resolve('.scratch'), 'no-such-dir-xyz')).freeDiskGb).toBeUndefined();
  });
});
