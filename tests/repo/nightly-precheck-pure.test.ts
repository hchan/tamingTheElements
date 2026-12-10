import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { describePrecheck, failureLines, makePrecheck, precheckNote, precheckPath, readPrecheck, readPrecheckChecked, tailLines, writePrecheck } from '../../tools/ci/nightly-precheck';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(scratchRoot(), 'precheck-'));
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

  it('a failed gate keeps the failure lines, not a column of green passes, and strips colour codes', () => {
    const pass = Array.from({ length: 40 }, (_, i) => ` \u001b[32m✓\u001b[39m core src/a${String(i)}.test.ts (3 tests) 4ms`);
    const out = { stdout: [...pass, ' FAIL  core src/b.test.ts > x', 'AssertionError: expected 1 to be 2', ...pass].join('\n'), stderr: '' };
    expect(failureLines(out)).toEqual([' FAIL  core src/b.test.ts > x', 'AssertionError: expected 1 to be 2']);
    expect(makePrecheck('abc', false, 't', out).tail).toEqual(failureLines(out));
    expect(failureLines({ stdout: 'a\nb', stderr: '' })).toEqual(['a', 'b']);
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

  describe('precheckNote', () => {
    const sha = '1234567890abcdef';
    const red = (failing?: string[]) => ({ schema: 1 as const, sha, pass: false, finishedAt: 't', ...(failing ? { failing } : {}) });

    it('returns empty for an undefined status', () => {
      expect(precheckNote(undefined, sha)).toBe('');
    });

    it('returns empty for a passing run', () => {
      expect(precheckNote({ ...red(['a']), pass: true }, sha)).toBe('');
    });

    it('returns empty when the status is for a different sha', () => {
      expect(precheckNote(red(['a']), 'ffffffffffff')).toBe('');
    });

    it('lists failing names joined by "; " after the 7-char sha', () => {
      expect(precheckNote(red(['a.test.ts', 'b.test.ts']), sha)).toBe('the 23:00 precheck gate:commit FAILED at 1234567: a.test.ts; b.test.ts');
    });

    it('says no test names were parsed when failing is missing or empty', () => {
      const want = 'the 23:00 precheck gate:commit FAILED at 1234567 (no test names parsed; see nightly-precheck.json tail)';
      expect(precheckNote(red(), sha)).toBe(want);
      expect(precheckNote(red([]), sha)).toBe(want);
    });
  });
});

describe('corrupt precheck file is unknown, never all-clear (nightly-precheck-corrupt-file-unknown)', () => {
  it('readPrecheckChecked: missing is undefined, a torn or wrong-schema file is corrupt and names the file', () => {
    const d = tmp();
    expect(readPrecheckChecked(d)).toBeUndefined();
    writeFileSync(precheckPath(d), '{"schema":1,"sha":"ab');
    expect(readPrecheckChecked(d)).toMatchObject({ kind: 'corrupt', file: precheckPath(d) });
    writeFileSync(precheckPath(d), JSON.stringify({ schema: 2, sha: 'a' }));
    expect(readPrecheckChecked(d)).toMatchObject({ kind: 'corrupt' });
    writePrecheck(d, makePrecheck('abcdef0', false, 't'));
    expect(readPrecheckChecked(d)).toMatchObject({ sha: 'abcdef0', pass: false });
  });

  it('precheckNote states an unreadable precheck file with its name, stays empty when missing or passing', () => {
    const note = precheckNote({ kind: 'corrupt', file: '/x/nightly-precheck.json', why: 'bad json' }, 'abcdef0123');
    expect(note).toContain('unreadable');
    expect(note).toContain('nightly-precheck.json');
    expect(precheckNote(undefined, 'abcdef0123')).toBe('');
    expect(precheckNote(makePrecheck('abcdef0123', true, 't'), 'abcdef0123')).toBe('');
  });
});
