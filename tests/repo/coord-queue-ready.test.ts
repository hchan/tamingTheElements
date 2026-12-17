import { describe, expect, it } from 'vitest';
import { mqQueuePath, formatQueueReady, gateState, queueReady, queueReadyText, type QueueReadyIo } from '../../tools/ci/coord-queue-ready';

const trees = ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => ({ path: `/w/${n}`, branch: n === 'f' ? 'other' : `worktree-agent-${n}` }));
const subj: Record<string, string> = { a: 'Do a (slug-a)', b: 'Do b (slug-b)', c: 'Do c (slug-c)', d: 'Do d (slug-d)', e: 'Do e (slug-e)', f: 'Do f (slug-f)' };
const gates: Record<string, string> = {
  '/w/a/.scratch/gate-result.json': JSON.stringify({ exit: 0, sha: 'sha-a' }),
  '/w/e/.scratch/gate-result.json': JSON.stringify({ exit: 0, sha: 'old' }),
};
const io: QueueReadyIo = {
  git: (cwd, args) => {
    const n = cwd.slice(-1);
    if (args[0] === 'status') return n === 'b' ? ' M x\n' : '';
    if (args[0] === 'rev-list') return '1\n';
    if (args[0] === 'rev-parse') return `sha-${n}\n`;
    if (args[0] === 'log' && args[1] === 'main') return 'Merge Do d (slug-d)\n';
    return `${subj[n] ?? ''}\n`;
  },
  read: (p) => gates[p],
};

describe('coord-queue-ready', () => {
  it('excludes dirty, queued, merged-slug and non-agent branches; reports gate states', () => {
    const rows = queueReady(trees, 'Merge Do d (slug-d)\n', '- [ ] worktree-agent-c | x\n', io);
    expect(rows.map((r) => [r.branch, r.gate])).toEqual([['worktree-agent-a', 'green'], ['worktree-agent-e', 'stale']]);
    expect(rows[0]).toMatchObject({ sha: 'sha-a', slug: 'slug-a', subject: 'Do a (slug-a)' });
  });
  it('drops 0-ahead branches', () => {
    expect(queueReady(trees.slice(0, 1), '', '', { ...io, git: (c, a) => (a[0] === 'rev-list' ? '0\n' : io.git(c, a)) })).toEqual([]);
  });
  it('collapses branches with no non-merge commit beyond main into one line and names main-sync tips by their real subject', () => {
    const git: QueueReadyIo['git'] = (c, a) => {
      const n = c.slice(-1);
      if (a[0] === 'rev-list') return a.includes('--no-merges') ? (n === 'b' ? '0\n' : '1\n') : '2\n';
      if (a[0] === 'log' && a.includes('--no-merges')) return 'Real work (slug-a)\n';
      if (a[0] === 'log' && a[1] === '-1') return n === 'a' ? "Merge branch 'main' into worktree-agent-a\n" : 'Do x (slug-x)\n';
      return io.git(c, a);
    };
    const t = queueReadyText(trees.slice(0, 2), { ...io, git: (c, a) => (c === '/w/b' && a[0] === 'status' ? '' : git(c, a)) }, '/missing');
    expect(t).toContain('worktree-agent-a  sha-a  slug-a  Real work (slug-a)');
    expect(t).not.toContain('worktree-agent-b');
    expect(t).toContain('1 already in main');
  });
  it('gateState', () => {
    expect(gateState(undefined, 'h')).toBe('unknown');
    expect(gateState('{"exit":0,"sha":"h"}', 'h')).toBe('green');
    expect(gateState('{"exit":1,"sha":"h"}', 'h')).toBe('unknown');
    expect(gateState('{"exit":0,"sha":"x"}', 'h')).toBe('stale');
    expect(gateState('nope', 'h')).toBe('corrupt');
    expect(gateState('[1]', 'h')).toBe('corrupt');
    expect(gateState('null', 'h')).toBe('corrupt');
  });
  it('corrupt gate file is named distinctly from unknown', () => {
    expect(gateState('{bad', 'h')).toBe('corrupt');
    expect(gateState('[1]', 'h')).toBe('corrupt');
    expect(gateState('null', 'h')).toBe('corrupt');
    expect(gateState(undefined, 'h')).toBe('unknown');
    const row = { branch: 'b', sha: 's', slug: 'x', subject: 'S' };
    const corrupt = formatQueueReady([{ ...row, gate: 'corrupt' }]);
    expect(corrupt).toContain('gate UNREADABLE');
    expect(corrupt).not.toBe(formatQueueReady([{ ...row, gate: 'unknown' }]));
  });
  it('text: absent queue file is empty, errors never throw', () => {
    const t = queueReadyText(trees, io, '/missing');
    expect(t).toContain('worktree-agent-a  sha-a  slug-a  Do a (slug-a)  gate:green');
    expect(t).not.toContain('slug-d');
    expect(queueReadyText(trees, { ...io, git: () => { throw new Error('x'); } })).toBe('(unavailable)');
    expect(formatQueueReady([])).toBe('(none)');
  });
  it('lists worktrees whose git calls throw as unreadable', () => {
    const t = queueReadyText(trees, { ...io, git: (c, a) => { if (c === '/w/b' && a[0] === 'status') throw new Error('x'); return io.git(c, a); } }, '/missing');
    expect(t).toContain('unreadable: worktree-agent-b');
    expect(t).toContain('worktree-agent-a  sha-a  slug-a  Do a (slug-a)  gate:green');
    expect(queueReadyText(trees, io, '/missing')).not.toContain('unreadable');
  });
  it('queue path honours TTE_MQ_DIR', () => {
    expect(mqQueuePath({ TTE_MQ_DIR: '/x/mq' })).toBe('/x/mq/mq.queue');
  });
});
