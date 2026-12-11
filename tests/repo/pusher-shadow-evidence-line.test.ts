import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { shadowEvidenceLine, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const TREE = 'b'.repeat(40);
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'shadow-line-'));
};
const row = (check: EvidenceRow['check'], over: Partial<EvidenceRow> = {}): EvidenceRow =>
  ({ sha: SHA, tree: TREE, check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l', ...over });

function line(opts: { rows?: EvidenceRow[]; tree?: string; throws?: boolean; pathIsDir?: boolean; noPath?: boolean }): { out: string | undefined; calls: string[][] } {
  const dir = scratch();
  const path = opts.pathIsDir === true ? dir : join(dir, 'evidence.jsonl');
  for (const r of opts.rows ?? []) appendEvidence(r, path);
  const calls: string[][] = [];
  const d: PusherDeps = {
    env: {}, repo: '.', leaseDir: join(dir, 'locks'), now: () => 0, sleep: () => Promise.resolve(), hardStopMs: 0,
    run: (_c, args) => {
      calls.push([...args]);
      if (opts.throws === true) throw new Error('boom');
      return { code: 0, stdout: `${opts.tree ?? TREE}\n`, stderr: '' };
    },
    ...(opts.noPath === true ? {} : { evidencePath: path }),
  };
  return { out: shadowEvidenceLine(d, SHA), calls };
}

describe('shadowEvidenceLine', () => {
  it('returns undefined and runs nothing when no evidence path is set', () => {
    const r = line({ noPath: true });
    expect(r.out).toBeUndefined();
    expect(r.calls).toEqual([]);
  });

  it('asks for the tree of the sha', () => {
    expect(line({ rows: [] }).calls).toEqual([['rev-parse', `${SHA}^{tree}`]]);
  });

  it('says the tree is unknown when the command prints nothing', () => {
    expect(line({ tree: '  ' }).out).toBe('evidence (shadow): tree unknown, not judged');
  });

  it('would allow when gate-commit and e2e-full are both ok and full', () => {
    expect(line({ rows: [row('gate-commit'), row('e2e-full')] }).out).toBe('evidence (shadow): would allow this push');
  });

  it('would allow an important-tier e2e-full', () => {
    expect(line({ rows: [row('gate-commit'), row('e2e-full', { coverage: 'important' })] }).out).toBe('evidence (shadow): would allow this push');
  });

  it('would refuse with both reasons when the ledger is empty', () => {
    expect(line({ rows: [] }).out).toBe(
      `evidence (shadow): would refuse: gate-commit: no evidence for ${SHA.slice(0, 9)}; e2e-full: no evidence for ${SHA.slice(0, 9)}`);
  });

  it('would refuse on a red verdict, naming only that check', () => {
    const out = line({ rows: [row('gate-commit'), row('e2e-full', { verdict: 'red' })] }).out;
    expect(out).toBe('evidence (shadow): would refuse: e2e-full: verdict red');
  });

  it('would refuse on partial coverage', () => {
    const out = line({ rows: [row('gate-commit', { coverage: 'partial' }), row('e2e-full')] }).out;
    expect(out).toBe('evidence (shadow): would refuse: gate-commit: ok but coverage is partial');
  });

  it('ignores rows for another tree', () => {
    const out = line({ rows: [row('gate-commit', { tree: 'c'.repeat(40) }), row('e2e-full')] }).out;
    expect(out).toBe(`evidence (shadow): would refuse: gate-commit: no evidence for ${SHA.slice(0, 9)}`);
  });

  it('reports unavailable with the message when the command throws', () => {
    expect(line({ throws: true }).out).toBe('evidence (shadow): unavailable (boom)');
  });

  it('reports unavailable when the ledger cannot be read', () => {
    expect(line({ pathIsDir: true }).out).toMatch(/^evidence \(shadow\): unavailable \(.+\)$/);
  });

  it('never contains a URL or host in any branch', () => {
    const outs = [
      line({ tree: '  ' }).out, line({ rows: [] }).out, line({ throws: true }).out,
      line({ rows: [row('gate-commit'), row('e2e-full')] }).out,
    ];
    for (const o of outs) {
      expect(o).toMatch(/^evidence \(shadow\): \S/);
      expect(o).not.toMatch(/https?:|:\/\/|@|\.(com|org|net|local)\b/i);
    }
  });
});
