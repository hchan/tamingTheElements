import { describe, expect, it } from 'vitest';
import { ensureForkFresh } from '../../tools/ci/merge-queue-fork';
import { DURATIONS_FILE, onlyGeneratedConflicts, resolveDurationsConflict } from '../../tools/ci/merge-queue-durations';

describe('merge:queue durations-only conflict auto-resolve', () => {
  it('decides on the file list', () => {
    expect(onlyGeneratedConflicts([DURATIONS_FILE])).toBe(true);
    expect(onlyGeneratedConflicts([DURATIONS_FILE, 'a.ts'])).toBe(false);
    expect(onlyGeneratedConflicts([])).toBe(false);
  });
  it('takes main side, commits, syncs and commits again', () => {
    const calls: string[] = [];
    let syncs = 0;
    const r = resolveDurationsConflict('M', {
      git: (a) => {
        calls.push(a.join(' '));
        if (a[0] === 'merge') return { status: 1, stdout: '' };
        if (a[0] === 'diff' && a[1] === '--name-only') return { status: 0, stdout: `${DURATIONS_FILE}\n` };
        if (a[0] === 'diff') return { status: 1, stdout: '' };
        return { status: 0, stdout: '' };
      },
      sync: () => (syncs++, true),
    });
    expect(r).toEqual({ ok: true });
    expect(syncs).toBe(1);
    expect(calls).toContain(`checkout --theirs ${DURATIONS_FILE}`);
    expect(calls.filter((c) => c.startsWith('commit')).length).toBe(2);
  });
  it('ensureForkFresh takes the resolved path for durations-only conflicts', () => {
    let behind = 99;
    let resolved = 0;
    const r = ensureForkFresh('b', {
      behind: () => behind,
      rebase: () => false,
      hasWorktree: () => true,
      mergeInWorktree: () => ({ ok: false, conflicts: [DURATIONS_FILE] }),
      resolveGenerated: () => ((behind = 0), resolved++, { ok: true }),
    });
    expect(r).toEqual({ ok: true, rebased: true });
    expect(resolved).toBe(1);
  });
  it('refuses with the old message when another file conflicts too', () => {
    let resolved = 0;
    const r = ensureForkFresh('b', {
      behind: () => 99,
      rebase: () => false,
      hasWorktree: () => true,
      mergeInWorktree: () => ({ ok: false, conflicts: [DURATIONS_FILE, 'src/x.ts'] }),
      resolveGenerated: () => (resolved++, { ok: true }),
    });
    expect(resolved).toBe(0);
    expect(!r.ok && r.message).toContain(`merging main in its worktree conflicts in: ${DURATIONS_FILE}, src/x.ts; resolve by hand`);
  });
});
