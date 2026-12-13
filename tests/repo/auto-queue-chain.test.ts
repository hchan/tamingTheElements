import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/auto-queue-chain';
import { namesIn, oneLine, planChain, renderChain, shellQuote, type Candidate } from '../../tools/ci/auto-queue-chain-pure';

const c = (branch: string, ahead: number, subject = `Work on ${branch}`): Candidate => ({ branch, ahead, subject });

describe('auto-queue-chain: namesIn', () => {
  it('pulls every wt-* name out of chain or queue text', () => {
    const text = 'm wt-idea-b36 "Merge x"\n- wt-idea-h11 (ready)\nsee wt-fix-queue.\nnot a branch: mywt-x';
    expect([...namesIn(text)].sort()).toEqual(['wt-fix-queue', 'wt-idea-b36', 'wt-idea-h11']);
  });
});

describe('auto-queue-chain: planChain', () => {
  it('queues branches ahead of main, sorted by name', () => {
    const plan = planChain([c('wt-b', 2), c('wt-a', 1)], new Set());
    expect(plan.queue.map((q) => q.branch)).toEqual(['wt-a', 'wt-b']);
    expect(plan.skipped).toEqual([]);
  });
  it('skips branches already merged into main (no commits ahead)', () => {
    const plan = planChain([c('wt-done', 0), c('wt-new', 3)], new Set());
    expect(plan.queue.map((q) => q.branch)).toEqual(['wt-new']);
    expect(plan.skipped).toEqual([{ branch: 'wt-done', reason: 'merged' }]);
  });
  it('drops branches already named in a chain or queue file', () => {
    const plan = planChain([c('wt-listed', 1), c('wt-free', 1)], new Set(['wt-listed']));
    expect(plan.queue.map((q) => q.branch)).toEqual(['wt-free']);
    expect(plan.skipped).toEqual([{ branch: 'wt-listed', reason: 'listed' }]);
  });
  it('refuses names that are not safe to put in a shell script', () => {
    const plan = planChain([c('wt-x;rm', 1), c('main', 1)], new Set());
    expect(plan.queue).toEqual([]);
    expect(plan.skipped.map((s) => s.reason)).toEqual(['bad-name', 'bad-name']);
  });
  it('uses the first line of the tip subject as the merge subject', () => {
    const plan = planChain([c('wt-s', 1, 'Add thing (idea-x)\n\nbody')], new Set());
    expect(plan.queue[0]?.subject).toBe('Add thing (idea-x)');
    expect(oneLine('  one \ntwo')).toBe('one');
  });
});

describe('auto-queue-chain: renderChain', () => {
  const text = renderChain([{ branch: 'wt-idea-b41', subject: "Auto queue merge chain script (idea-b41)" }]);

  it('is valid sh', () => {
    const r = spawnSync('sh', ['-n'], { input: text, encoding: 'utf8', timeout: 60_000 });
    expect(r.status, r.stderr).toBe(0);
  });
  it('retries only on merge:queue exit 6 and returns any other failure', () => {
    expect(text).toContain('[ "$rc" = 6 ] || return "$rc"; sleep 20;');
    expect(text.match(/sleep 20/g)?.length).toBe(1);
  });
  it('skips a branch already on main before merging', () => {
    expect(text).toContain('git rev-list --count "main..$b"');
    expect(text).toContain('] && return 0;');
  });
  it('never merges by hand: the only merge call is merge:queue', () => {
    expect(text).toContain('corepack pnpm merge:queue "$b" "$s"');
    expect(text).not.toMatch(/git merge|git push/);
  });
  it('stops the chain on a non-retry failure and quotes the subject', () => {
    expect(text).toContain("m 'wt-idea-b41' 'Auto queue merge chain script (idea-b41)' || exit $?");
    expect(shellQuote("it's")).toBe("'it'\\''s'");
  });
  it('renders an empty queue as a valid script with no merge lines', () => {
    expect(renderChain([])).not.toMatch(/^m '/m);
  });
});

describe('auto-queue-chain: parseArgs', () => {
  it('parses --out and --skip', () => {
    expect(parseArgs(['--out', 'chain.sh', '--skip', 'a.sh'])).toEqual({ out: 'chain.sh', skip: ['a.sh'] });
    expect(parseArgs([])).toEqual({ out: undefined, skip: [] });
  });
  it('returns undefined (usage error) for an unknown flag', () => {
    expect(parseArgs(['--nope'])).toBeUndefined();
  });
  it('returns undefined when --out or --skip has no value', () => {
    expect(parseArgs(['--out'])).toBeUndefined();
    expect(parseArgs(['--skip'])).toBeUndefined();
  });
  it('rejects a flag token as the value of --out or --skip', () => {
    expect(parseArgs(['--out', '--skip'])).toBeUndefined();
    expect(parseArgs(['--skip', '--out'])).toBeUndefined();
  });
  it('accepts a repeated --skip and keeps every file in order', () => {
    expect(parseArgs(['--skip', 'a.sh', '--skip', 'b.sh'])).toEqual({ out: undefined, skip: ['a.sh', 'b.sh'] });
  });
});
