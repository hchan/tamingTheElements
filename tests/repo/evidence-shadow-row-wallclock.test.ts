import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pushMerged, type LandDeps, type PushGreens } from '../../tools/ci/nightly-fix-land';
import { pushThroughPusher, type PushDeps } from '../../tools/ci/nightly-push';
import { fakeSha } from './helpers/fake-sha';

// Both real callers of the pusher build `now: () => d.now().getTime()`; the evidence-shadow.jsonl row must carry that wall clock.
const SHA = fakeSha('a');
const TREE = 'b'.repeat(40);
const START = new Date(2026, 11, 3, 2, 0, 0);
const NOW = new Date(START.getTime() + 90_000);

const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'shadow-wallclock-'));
};

/** Fake git: common dir is `common`; the tip is a fast-forward of origin/main; the push itself succeeds. */
const fakeRun = (common: string): PushDeps['run'] => (cmd, args) => {
  const a = args.join(' ');
  const ok = (stdout = ''): { code: number; stdout: string; stderr: string } => ({ code: 0, stdout, stderr: '' });
  if (cmd !== 'git') return ok();
  if (a.includes('--git-common-dir')) return ok(`${common}\n`);
  if (a.startsWith('rev-parse') && a.includes('^{tree}')) return ok(`${TREE}\n`);
  if (a.includes('merge-base --is-ancestor') && args[args.length - 2] === SHA && args[args.length - 1] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
  return ok();
};

const readRows = (common: string): { at: string; sha: string }[] =>
  readFileSync(join(common, 'tte-gate', 'evidence-shadow.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { at: string; sha: string });

function setup(): string {
  const common = scratch();
  mkdirSync(join(common, 'tte-gate'), { recursive: true });
  return common;
}

describe('evidence-shadow row carries the injected wall clock', () => {
  it('nightly-push pushThroughPusher: row.at is d.now()', () => {
    const common = setup();
    const d: PushDeps = { env: {}, repo: common, statusDir: common, now: () => NOW, run: fakeRun(common), out: () => undefined, sleepSync: () => undefined };
    const o = pushThroughPusher(d, SHA, START.getTime(), 'test');
    expect(o.kind).toBe('pushed');
    const rows = readRows(common);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.sha).toBe(SHA);
    expect(new Date(rows[0]?.at ?? '').getTime()).toBe(NOW.getTime());
  });

  it('nightly-fix-land pushMerged: row.at is d.now()', () => {
    const common = setup();
    const d: LandDeps = { env: {}, repo: common, statusDir: common, now: () => NOW, run: fakeRun(common), out: () => undefined, sleepSync: () => undefined, localOffsetMin: () => 0 };
    const greens: PushGreens = { sameSpecsGreen: true, gateCommitOk: true, collateralOk: true, mergeOk: true };
    const r = pushMerged(d, SHA, START.getTime(), greens);
    expect(r.blockers).toEqual([]);
    const rows = readRows(common);
    expect(rows).toHaveLength(1);
    expect(new Date(rows[0]?.at ?? '').getTime()).toBe(NOW.getTime());
  });
});
