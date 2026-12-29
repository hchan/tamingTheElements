import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildCheckBuilderResult } from '../../tools/ci/check-builder-result';
import { findPcPass, pcPassForMerge, pcPassLine } from '../../tools/ci/merge-queue-pc-pass';
import { repoRoot as ROOT } from './helpers/repo-root';

mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = realpathSync(mkdtempSync(join(ROOT, '.scratch/mq-pc-pass-')));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();

/** main plus a `feat` worktree one docs commit ahead. */
function makeRepo(): { root: string; wt: string; base: string; tip: string } {
  const dir = mkdtempSync(join(scratch, 'r-'));
  const root = join(dir, 'main');
  const wt = join(dir, 'feat');
  mkdirSync(join(root, 'docs'), { recursive: true });
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 't@t');
  git(root, 'config', 'user.name', 't');
  writeFileSync(join(root, '.gitignore'), '.scratch/\n');
  writeFileSync(join(root, 'docs/a.md'), 'a\n');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'base');
  const base = git(root, 'rev-parse', 'HEAD');
  git(root, 'worktree', 'add', '-q', '-b', 'feat', wt);
  writeFileSync(join(wt, 'docs/b.md'), 'b\n');
  git(wt, 'add', '.');
  git(wt, 'commit', '-qm', 'feat');
  return { root, wt, base, tip: git(wt, 'rev-parse', 'HEAD') };
}

/** A merge commit of feat on main: its tree equals feat's tip tree. */
function merged(): ReturnType<typeof makeRepo> & { mergeSha: string } {
  const r = makeRepo();
  git(r.root, 'merge', '-q', '--no-ff', 'feat', '-m', 'Merge feat (wp)');
  return { ...r, mergeSha: git(r.root, 'rev-parse', 'HEAD') };
}

const treeOf = (root: string, sha: string): string => git(root, 'rev-parse', `${sha}^{tree}`);

function ledger(root: string, ...rows: (object | string)[]): void {
  mkdirSync(join(root, '.git/tte-gate'), { recursive: true });
  writeFileSync(join(root, '.git/tte-gate/evidence.jsonl'), rows.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join(''));
}
const row = (root: string, sha: string, over: object = {}): object => ({
  sha, tree: treeOf(root, sha), check: 'gate-commit', verdict: 'ok', coverage: 'full', ranOn: 'pc', at: '2026-12-28T10:00:00.000Z', logRef: 'pc-gate/j1', ...over,
});

const output = (sha: string, rc = 0, ran = `gate ran on: PC (job j1, cpu-short lane) -> exit ${String(rc)}`): string => `gate: submitted j1 for ${sha.slice(0, 7)} (gate:commit of committed HEAD)\n${ran}\n`;
function result(wt: string, sha: string, exit = 0, out = output(sha, exit), patch: object = {}): void {
  mkdirSync(join(wt, '.scratch'), { recursive: true });
  writeFileSync(join(wt, '.scratch/check-builder-result.json'), JSON.stringify({ ...buildCheckBuilderResult(sha, exit, out, new Date('2026-12-28T11:00:00Z')), ...patch }));
}

const find = (r: { root: string; mergeSha: string }): ReturnType<typeof findPcPass> => pcPassForMerge(r.root, join(r.root, '.git'), r.mergeSha, 'feat');

describe('merge:queue reuses a PC full-gate pass of the same tree', () => {
  it('accepts an evidence ledger pass of another commit with the identical tree, and names sha, tree and time', () => {
    const r = merged();
    ledger(r.root, row(r.root, r.tip));
    const p = find(r);
    expect(p).toMatchObject({ sha: r.tip, tree: treeOf(r.root, r.mergeSha), at: '2026-12-28T10:00:00.000Z' });
    const line = pcPassLine(p as NonNullable<typeof p>);
    for (const s of ['tests/repo skipped', r.tip, treeOf(r.root, r.mergeSha), '2026-12-28T10:00:00.000Z', 'pc-gate/j1']) expect(line).toContain(s);
  });

  it('accepts the check:builder PC pass in the branch worktree', () => {
    const r = merged();
    result(r.wt, r.tip);
    expect(find(r)).toMatchObject({ sha: r.tip, at: '2026-12-28T11:00:00.000Z' });
  });

  it('rejects a pass of a different tree, from either record', () => {
    const r = merged();
    ledger(r.root, row(r.root, r.base), row(r.root, r.base, { tree: treeOf(r.root, r.mergeSha) })); // second row: its tree does not match its sha
    result(r.wt, r.base);
    expect(find(r)).toBeUndefined();
  });

  it.each([
    ['a red run', { verdict: 'red' }],
    ['a cancelled run', { verdict: 'not-run' }],
    ['a lost run', { verdict: 'infra-lost' }],
    ['a Mac gate', { ranOn: 'mac-gate' }],
    ['the Mac nightly precheck', { ranOn: 'mac-nightly' }],
    ['a partial run', { coverage: 'partial' }],
    ['a unit-only run', { check: 'unit' }],
    ['a full e2e run', { check: 'e2e-full' }],
  ])('rejects %s in the ledger', (_n, over) => {
    const r = merged();
    ledger(r.root, row(r.root, r.tip, over));
    expect(find(r)).toBeUndefined();
  });

  it('a red on the same tree vetoes every pass', () => {
    const r = merged();
    result(r.wt, r.tip);
    ledger(r.root, row(r.root, r.tip), row(r.root, r.mergeSha, { verdict: 'red' }));
    expect(find(r)).toBeUndefined();
    ledger(r.root, row(r.root, r.tip));
    result(r.wt, r.tip, 1);
    expect(find(r)).toBeUndefined();
  });

  it('rejects a torn ledger even beside a good row', () => {
    const r = merged();
    result(r.wt, r.tip);
    ledger(r.root, row(r.root, r.tip), '{"sha":"tor');
    expect(find(r)).toBeUndefined();
  });

  it('rejects a builder result that is not a PC pass of the commit it names', () => {
    const r = merged();
    const no = (exit: number, out: string, patch: object = {}): void => {
      result(r.wt, r.tip, exit, out, patch);
      expect(find(r), `${out} ${JSON.stringify(patch)}`).toBeUndefined();
    };
    no(0, output(r.tip, 0, 'gate ran on: Mac (fallback: PC or job server not usable)'));
    no(1, output(r.tip, 0));
    no(0, 'check:builder cache hit\n');
    no(0, output(r.base)); // the job was given another commit: HEAD moved during the wait
    no(0, output(r.tip), { jobSha: undefined }); // a result written before jobSha existed
    no(0, output(r.tip), { sha: r.tip.slice(0, 7) });
    no(0, output(r.tip), { finishedAt: 'x' });
    writeFileSync(join(r.wt, '.scratch/check-builder-result.json'), '{ torn');
    expect(find(r)).toBeUndefined();
  });

  it('gives no pass with no records, an unknown merge sha or a branch without a worktree', () => {
    const r = merged();
    expect(find(r)).toBeUndefined();
    result(r.wt, r.tip);
    expect(find({ root: r.root, mergeSha: '0'.repeat(40) })).toBeUndefined();
    expect(pcPassForMerge(r.root, join(r.root, '.git'), r.mergeSha, 'no-such-branch')).toBeUndefined();
  });
});

describe('merge:queue CLI: the post-merge tests/repo run', () => {
  /** Runs merge-queue.ts in a temp repo; fake corepack records its arguments, fake pgrep sees no gate. */
  function run(record: (r: ReturnType<typeof makeRepo>) => void): { status: number | null; err: string; calls: string } {
    const r = makeRepo();
    record(r);
    const bin = mkdtempSync(join(scratch, 'bin-'));
    const log = join(bin, 'calls.log');
    writeFileSync(join(bin, 'corepack'), '#!/bin/sh\necho "$*" >> "$FAKE_LOG"\n');
    writeFileSync(join(bin, 'pgrep'), '#!/bin/sh\nexit 1\n');
    for (const f of ['corepack', 'pgrep']) chmodSync(join(bin, f), 0o755);
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('TTE_') && !k.startsWith('GIT_')));
    const out = spawnSync(join(ROOT, 'node_modules/.bin/tsx'), [join(ROOT, 'tools/ci/merge-queue.ts'), '--allow-stale', '--keep-worktree', 'feat', 'Merge feat (wp)'], {
      cwd: r.root, encoding: 'utf8', timeout: 120_000, env: { ...env, HOME: bin, FAKE_LOG: log, PATH: `${bin}:${process.env['PATH'] ?? ''}` },
    });
    return { status: out.status, err: `${out.stdout}\n${out.stderr}`, calls: readFileSync(log, 'utf8') };
  }

  it('is skipped, with one line naming the evidence, when the branch passed on the PC', () => {
    let tip = '';
    const x = run((r) => { tip = r.tip; result(r.wt, r.tip); });
    expect(x.status, x.err).toBe(0);
    expect(x.calls).toContain('gate:fast');
    expect(x.calls).not.toContain('--project repo');
    expect(x.err.split('\n').filter((l) => l.includes('tests/repo skipped:'))).toHaveLength(1);
    expect(x.err).toContain(tip);
  }, 150_000);

  it('runs as before without a PC pass', () => {
    const x = run(() => undefined);
    expect(x.status, x.err).toBe(0);
    expect(x.calls).toContain('--project repo');
    expect(x.err).not.toContain('tests/repo skipped:');
  }, 150_000);
});
