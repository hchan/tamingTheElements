import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bisect, readRedmainStatus, suspectsSince, writeRedmainStatus, type Git } from '../../tools/ci/redmain-fix-parts';
import { EMPTY_REDMAIN } from '../../tools/ci/redmain-fix-logic';
import { MAX_ROUNDS } from '../../tools/ci/redmain-state';

const scratch = (): string => {
  const base = join(process.cwd(), '.scratch', 'redmain-fix-parts-test');
  mkdirSync(base, { recursive: true });
  return mkdtempSync(join(base, 'd-'));
};

describe('redmain-fix-parts status io', () => {
  it('missing file is the empty idle status', () => {
    expect(readRedmainStatus(scratch())).toEqual(EMPTY_REDMAIN);
  });
  it('write then read round-trips', () => {
    const dir = scratch();
    writeRedmainStatus(dir, { ...EMPTY_REDMAIN, state: 'fixing', rounds: 2, reason: 'x' });
    const s = readRedmainStatus(dir);
    expect(s.state).toBe('fixing');
    expect(s.rounds).toBe(2);
  });
  it('unreadable status is needs-human at the round cap, never idle', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'redmain-status.json'), '{not json');
    const s = readRedmainStatus(dir);
    expect(s.state).toBe('needs-human');
    expect(s.rounds).toBe(MAX_ROUNDS);
  });
  it('wrong schema is unreadable too', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'redmain-status.json'), '{"schema":2}');
    expect(readRedmainStatus(dir).reason).toContain('wrong schema');
  });
});

describe('redmain-fix-parts suspectsSince', () => {
  it('groups file names under their commit', () => {
    const git: Git = () => ({ code: 0, stdout: '@@aaa\tfirst\tsubject\na.ts\nb.ts\n@@bbb\tsecond\nc.ts\n', stderr: '' });
    expect(suspectsSince('/r', 'g', 's', git)).toEqual([
      { sha: 'aaa', subject: 'first\tsubject', files: ['a.ts', 'b.ts'] },
      { sha: 'bbb', subject: 'second', files: ['c.ts'] },
    ]);
  });
  it('returns nothing without a last green or sha', () => {
    const git: Git = () => { throw new Error('no git'); };
    expect(suspectsSince('/r', null, 's', git)).toEqual([]);
    expect(suspectsSince('/r', 'g', '', git)).toEqual([]);
  });
});

describe('redmain-fix-parts bisect', () => {
  it('stops with a reason when there is no last green', () => {
    const d = { repo: '/r', env: {}, run: () => { throw new Error('no run'); } };
    expect(bisect(d, '', 'red', ['x.test.ts'], () => ({ code: 0, stdout: '', stderr: '' }))).toBe('no last-green sha to bisect from');
  });
});
