import { describe, expect, it } from 'vitest';
import { formatQueueReady, gateState, isMergeFromMain, queueReady, type QueueReadyIo } from '../../tools/ci/coord-queue-ready';

const trees = (...b: string[]) => b.map((branch) => ({ branch, path: `/w/${branch}` })) as never;
const mkIo = (o: { dirty?: string; ahead?: string; subject?: string; gate?: string; throws?: boolean }): QueueReadyIo => ({
  git: (_c, a) => {
    if (o.throws) throw new Error('boom');
    if (a[0] === 'status') return o.dirty ?? '';
    if (a[0] === 'rev-list') return o.ahead ?? '2\n';
    if (a[0] === 'rev-parse') return 'abcdef0123456789';
    return o.subject ?? 'Do thing (my-slug)';
  },
  read: () => o.gate,
});

describe('coord-queue-ready audit (1218ax)', () => {
  it('gateState classifies absent, corrupt, missing sha, stale, green and non-zero exit', () => {
    expect(gateState(undefined, 'h')).toBe('unknown');
    expect(gateState('{', 'h')).toBe('corrupt');
    expect(gateState('null', 'h')).toBe('corrupt');
    expect(gateState('[]', 'h')).toBe('corrupt');
    expect(gateState('{"exit":0}', 'h')).toBe('unknown');
    expect(gateState('{"exit":0,"sha":""}', 'h')).toBe('unknown');
    expect(gateState('{"exit":0,"sha":"x"}', 'h')).toBe('stale');
    expect(gateState('{"exit":0,"sha":"h"}', 'h')).toBe('green');
    expect(gateState('{"exit":1,"sha":"h"}', 'h')).toBe('unknown');
    expect(gateState('{"exit":"0","sha":"h"}', 'h')).toBe('unknown');
  });

  it('isMergeFromMain only matches merges of main at the start of the subject', () => {
    expect(isMergeFromMain("Merge branch 'main' into x")).toBe(true);
    expect(isMergeFromMain("Merge remote-tracking branch 'origin/main'")).toBe(true);
    expect(isMergeFromMain("Merge branch 'feature'")).toBe(false);
    expect(isMergeFromMain("x Merge branch 'main'")).toBe(false);
  });

  it('queueReady filters non-agent, dirty, merged, queued and already-merged slugs, and shortens the sha', () => {
    const merged = { count: 0 };
    const rows = queueReady(trees('main', 'worktree-agent-1'), '', '', mkIo({ gate: '{"exit":0,"sha":"abcdef0123456789"}' }), [], merged);
    expect(rows).toEqual([{ branch: 'worktree-agent-1', sha: 'abcdef012', slug: 'my-slug', subject: 'Do thing (my-slug)', gate: 'green' }]);
    expect(merged.count).toBe(0);
    expect(queueReady(trees('worktree-other'), '', '', mkIo({}))).toEqual([]);
    expect(queueReady(trees('worktree-agent-1'), 'Merge x ()', '', mkIo({ subject: 'no slug here' }))).toHaveLength(1);
    expect(queueReady(trees('worktree-agent-1'), '', '', mkIo({ dirty: ' M x' }))).toEqual([]);
    expect(queueReady(trees('worktree-agent-1'), '', 'worktree-agent-1', mkIo({}))).toEqual([]);
    expect(queueReady(trees('worktree-agent-1'), '', 'abcdef0123456789', mkIo({}))).toEqual([]);
    expect(queueReady(trees('worktree-agent-1'), 'Merge x (my-slug)', '', mkIo({}))).toEqual([]);
    const m2 = { count: 0 };
    expect(queueReady(trees('worktree-agent-1'), '', '', mkIo({ ahead: '0' }), [], m2)).toEqual([]);
    expect(m2.count).toBe(1);
    const bad: string[] = [];
    expect(queueReady(trees('worktree-agent-1'), '', '', mkIo({ throws: true }), bad)).toEqual([]);
    expect(bad).toEqual(['worktree-agent-1']);
  });

  it('formatQueueReady renders (none), gate states and UNREADABLE; slug falls back to a dash', () => {
    expect(formatQueueReady([])).toBe('(none)');
    const r = { branch: 'b', sha: 's', slug: '-', subject: 'sub' };
    expect(formatQueueReady([{ ...r, gate: 'stale' }, { ...r, gate: 'corrupt' }])).toBe('b  s  -  sub  gate:stale\nb  s  -  sub  gate UNREADABLE');
    expect(queueReady(trees('worktree-agent-1'), '', '', mkIo({ subject: 'no slug here' }))[0]?.slug).toBe('-');
  });
});
