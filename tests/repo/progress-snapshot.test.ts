import { describe, expect, it } from 'vitest';
import {
  buildSnapshot,
  countDoneMoves,
  countMerges,
  folderCounts,
  hourKey,
  nextHour,
  parseSnapshots,
  upsertSnapshot,
} from '../../tools/ci/progress-snapshot';

describe('progress snapshot', () => {
  it('keys an instant by its UTC hour start', () => {
    expect(hourKey(new Date('2026-11-27T10:42:13.999Z'))).toBe('2026-11-27T10:00:00Z');
    expect(nextHour('2026-11-27T23:00:00Z')).toBe('2026-11-28T00:00:00Z');
  });

  it('counts merge commits and skips blank lines', () => {
    const log = '1764237600\tMerge Merge push-nudge script (idea-h11)\n\n1764237700\tMerge overdue merge\n';
    expect(countMerges(log)).toBe(2);
    expect(countMerges('')).toBe(0);
  });

  it('counts distinct ideas/done paths, ignoring commit headers and other folders', () => {
    const log = [
      '1764237600',
      '',
      'ideas/done/a-idea.md',
      'ideas/in-progress/b.md',
      '1764237700',
      'ideas/done/a-idea.md',
      'ideas/done/c-idea.md',
      '',
    ].join('\n');
    expect(countDoneMoves(log)).toBe(2);
  });

  it('counts only .md files per folder and zero for missing folders', () => {
    expect(folderCounts({ brainstorm: ['x.md', 'y.txt'], done: ['d.md'] })).toEqual({
      brainstorm: 1,
      'in-progress': 0,
      done: 1,
      epics: 0,
    });
  });

  it('builds a snapshot from the git logs and listings', () => {
    const snap = buildSnapshot(
      '2026-11-27T10:00:00Z',
      { merges: '1\tMerge x\n', done: '2\nideas/done/q.md\n' },
      { brainstorm: ['a.md'] },
    );
    expect(snap).toEqual({
      hour: '2026-11-27T10:00:00Z',
      merges: 1,
      ideasDone: 1,
      folders: { brainstorm: 1, 'in-progress': 0, done: 0, epics: 0 },
    });
  });

  it('upserts one line per hour in hour order and skips bad lines', () => {
    const a = { hour: '2026-11-27T11:00:00Z', merges: 2, ideasDone: 0, folders: {} };
    const b = { hour: '2026-11-27T10:00:00Z', merges: 1, ideasDone: 0, folders: {} };
    const text = upsertSnapshot(`${JSON.stringify(a)}\nnot json\n`, b);
    expect(parseSnapshots(text).map((s) => s.hour)).toEqual(['2026-11-27T10:00:00Z', '2026-11-27T11:00:00Z']);
    const again = upsertSnapshot(text, { ...b, merges: 5 });
    const rows = parseSnapshots(again);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.merges).toBe(5);
    expect(again.endsWith('\n')).toBe(true);
  });
});
