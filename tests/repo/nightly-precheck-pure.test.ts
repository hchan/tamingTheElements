import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { describePrecheck, makePrecheck, precheckPath, readPrecheck, tailLines, writePrecheck } from '../../tools/ci/nightly-precheck';

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'precheck-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('nightly-precheck pure helpers', () => {
  it('tailLines drops blank lines and keeps the last n of stdout then stderr', () => {
    expect(tailLines({ stdout: 'a\n\nb\n', stderr: ' \nc\nd' }, 3)).toEqual(['b', 'c', 'd']);
  });

  it('makePrecheck keeps a tail only for a failed run with output', () => {
    expect(makePrecheck('abc', true, 't', { stdout: 'x', stderr: '' })).toEqual({ schema: 1, sha: 'abc', pass: true, finishedAt: 't' });
    expect(makePrecheck('abc', false, 't')).not.toHaveProperty('tail');
    expect(makePrecheck('abc', false, 't', { stdout: 'x', stderr: 'y' }).tail).toEqual(['x', 'y']);
  });

  it('write then read round-trips under precheckPath', () => {
    const d = tmp();
    const s = makePrecheck('deadbee', false, '2026-11-27T23:00:00Z', { stdout: 'boom', stderr: '' });
    writePrecheck(d, s);
    expect(precheckPath(d)).toBe(join(d, 'nightly-precheck.json'));
    expect(readPrecheck(d)).toEqual(s);
  });

  it('readPrecheck returns undefined for a missing file, bad JSON or a wrong schema', () => {
    const d = tmp();
    expect(readPrecheck(d)).toBeUndefined();
    writeFileSync(precheckPath(d), '{nope');
    expect(readPrecheck(d)).toBeUndefined();
    writeFileSync(precheckPath(d), JSON.stringify({ schema: 2, sha: 'a', pass: true, finishedAt: 't' }));
    expect(readPrecheck(d)).toBeUndefined();
  });

  it('describePrecheck prints nothing for undefined, one line for a pass, and indented tail for a fail', () => {
    expect(describePrecheck(undefined)).toEqual([]);
    expect(describePrecheck(makePrecheck('1234567890', true, 't'))).toEqual(['precheck gate:commit at 1234567: pass']);
    expect(describePrecheck(makePrecheck('1234567890', false, 't', { stdout: 'err1', stderr: '' }))).toEqual(['precheck gate:commit at 1234567: FAIL', '  | err1']);
  });
});
