import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { OWED_LEDGER, resolveLedgerConflict } from '../../tools/ci/merge-queue-pure';
import { parseOwed, removeOwed, type OwedRerun } from '../../tools/ci/owed-reruns';

const root = resolve('.scratch', 'merge-queue-ledger-conflict');
const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 });
const entry = (spec: string): OwedRerun => ({ spec, reason: 'r', addedBy: 'c', added: '2026-11-30', status: 'owed' });
const ledger = (specs: string[]): string => JSON.stringify({ entries: specs.map(entry) }, null, 2) + '\n';
const specsOf = (t: string): string[] => parseOwed(JSON.parse(t) as unknown).map((e) => e.spec);

function commitLedger(d: string, specs: string[], msg: string): void {
  writeFileSync(resolve(d, OWED_LEDGER), ledger(specs));
  git(d, 'add', '.');
  git(d, 'commit', '-q', '-m', msg);
}

/** Repo with ledger a,b,c,d on main; branches x (removes b) and y (removes c); x already merged into main. */
function repo(): string {
  const d = resolve(root, 'r');
  rmSync(d, { recursive: true, force: true });
  mkdirSync(resolve(d, 'tools/ci'), { recursive: true });
  git(d, 'init', '-q', '-b', 'main');
  commitLedger(d, ['a', 'b', 'c', 'd'], 'base');
  git(d, 'checkout', '-q', '-b', 'x');
  commitLedger(d, ['a', 'c', 'd'], 'x removes b');
  git(d, 'checkout', '-q', 'main');
  git(d, 'checkout', '-q', '-b', 'y');
  commitLedger(d, ['a', 'b', 'd'], 'y removes c');
  git(d, 'checkout', '-q', 'main');
  git(d, 'merge', '-q', '--no-ff', 'x', '-m', 'merge x');
  return d;
}

describe('merge:queue owed-reruns ledger conflict', () => {
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  it('two branches removing different specs conflict in git, and resolve to the same text as owed-reruns remove', () => {
    const d = repo();
    expect(() => git(d, 'merge', '--no-ff', 'y', '-m', 'merge y')).toThrow();
    const stage = (n: number): string => git(d, 'show', `:${String(n)}:${OWED_LEDGER}`);
    expect(git(d, 'diff', '--name-only', '--diff-filter=U').trim()).toBe(OWED_LEDGER);
    const text = resolveLedgerConflict(stage(1), stage(2), stage(3));
    const expected = JSON.stringify({ entries: removeOwed(removeOwed(parseOwed(JSON.parse(stage(1)) as unknown), 'b'), 'c') }, null, 2) + '\n';
    expect(text).toBe(expected);
    writeFileSync(resolve(d, OWED_LEDGER), text as string);
    git(d, 'add', OWED_LEDGER);
    git(d, 'commit', '-q', '--no-edit');
    expect(specsOf(readFileSync(resolve(d, OWED_LEDGER), 'utf8'))).toEqual(['a', 'd']);
  });
  it('keeps main-only additions and tolerates a spec main already removed', () => {
    const t = resolveLedgerConflict(ledger(['a', 'b']), ledger(['a', 'new']), ledger(['a']));
    expect(specsOf(t as string)).toEqual(['a', 'new']);
  });
  it('append vs append keeps both additions', () => {
    const t = resolveLedgerConflict(ledger(['a']), ledger(['a', 'mainNew']), ledger(['a', 'branchNew']));
    expect(specsOf(t as string)).toEqual(['a', 'mainNew', 'branchNew']);
  });
  it('keeps a branch edit (marked done) when main changed other entries', () => {
    const done = { ...entry('b'), status: 'done' as const };
    const branch = JSON.stringify({ entries: [entry('a'), done] });
    const t = resolveLedgerConflict(ledger(['a', 'b']), ledger(['a', 'b', 'mainNew']), branch);
    const out = parseOwed(JSON.parse(t as string) as unknown);
    expect(out.map((e) => e.spec)).toEqual(['a', 'b', 'mainNew']);
    expect(out[1]?.status).toBe('done');
  });
  it('returns undefined when both sides changed the same spec differently', () => {
    const edit = (st: 'done' | 'owed', reason: string): string => JSON.stringify({ entries: [{ ...entry('a'), status: st, reason }] });
    expect(resolveLedgerConflict(ledger(['a']), edit('done', 'm'), edit('owed', 'b'))).toBeUndefined();
    expect(resolveLedgerConflict(ledger(['a']), edit('owed', 'm'), ledger([]))).toBeUndefined();
  });
  it('refuses an unparseable side', () => {
    expect(resolveLedgerConflict('x', ledger(['a']), ledger(['a']))).toBeUndefined();
  });
});
