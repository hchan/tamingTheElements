import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main, type MainIo } from '../../tools/ci/e2e-runs';

const ROW = JSON.stringify({ state: 'pass', sha: 'abcdef1234567', rawId: 'r1', startedAt: '2026-11-30T01:00:00Z', finishedAt: '2026-11-30T02:00:00Z' });
const gitOk = (_c: string, args: string[]): string | null => (args[0] === 'rev-parse' ? '/nonexistent-common' : args[0] === 'log' ? 'subj' : '3');

describe('e2e-runs read and git errors', () => {
  let out = '';
  let err = '';
  beforeEach(() => {
    out = ''; err = '';
    vi.spyOn(process.stdout, 'write').mockImplementation((s) => { out += String(s); return true; });
    vi.spyOn(process.stderr, 'write').mockImplementation((s) => { err += String(s); return true; });
  });
  afterEach(() => { vi.restoreAllMocks(); });
  const run = (io: MainIo, args: string[] = ['--json']): number => main(args, '.', io);

  it('ENOENT history stays quiet and exits 0', () => {
    const readFile = (): string => { throw Object.assign(new Error('nope'), { code: 'ENOENT' }); };
    expect(run({ git: gitOk, readFile })).toBe(0);
    expect(err).toBe('');
    expect((JSON.parse(out) as { error?: string }).error).toBeUndefined();
  });

  it('a non-ENOENT read error warns naming the file and exits 1', () => {
    const readFile = (): string => { throw Object.assign(new Error('denied'), { code: 'EACCES' }); };
    expect(run({ git: gitOk, readFile })).toBe(1);
    expect(err).toContain('nightly-history.jsonl');
    expect((JSON.parse(out) as { error?: string }).error).toContain('nightly-history.jsonl');
  });

  it('a failing git log or rev-list warns naming the command and exits 1', () => {
    const git = (c: string, a: string[]): string | null => (a[0] === 'rev-list' ? null : gitOk(c, a));
    expect(run({ git, readFile: () => ROW })).toBe(1);
    expect(err).toContain('git rev-list');
    expect((JSON.parse(out) as { error?: string }).error).toContain('git rev-list');
  });

  it('healthy history and git exit 0', () => {
    expect(run({ git: gitOk, readFile: () => ROW }, [])).toBe(0);
    expect(err).toBe('');
  });
});
