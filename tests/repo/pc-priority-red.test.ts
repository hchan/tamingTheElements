import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { redSpecs } from '../../tools/ci/pc-priority-red';

const dirs: string[] = [];
function repo(known?: unknown, owed?: unknown): string {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const root = mkdtempSync(join(process.cwd(), '.scratch/pcred-'));
  dirs.push(root);
  mkdirSync(join(root, 'tools/ci'), { recursive: true });
  if (known !== undefined) writeFileSync(join(root, 'tools/ci/known-red.json'), typeof known === 'string' ? known : JSON.stringify(known));
  if (owed !== undefined) writeFileSync(join(root, 'tools/ci/owed-reruns.json'), typeof owed === 'string' ? owed : JSON.stringify(owed));
  return root;
}
const owedRow = (spec: string, status: 'owed' | 'done') => ({ spec, reason: 'r', addedBy: 'a', added: '2026-11-30', status });
const redRow = (file: string, extra: object = {}) => ({ file, titleIncludes: 't', ...extra });

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('redSpecs (recorded reds that make a PC retry high priority)', () => {
  it('returns none when both ledgers are missing', () => {
    expect(redSpecs(repo())).toEqual([]);
  });
  it('lists e2e known-red files, default kind and explicit e2e', () => {
    const root = repo({ entries: [redRow('tests/e2e/a.spec.ts'), redRow('tests/e2e/b.spec.ts', { kind: 'e2e' })] });
    expect(redSpecs(root)).toEqual(['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts']);
  });
  it('skips unit-kind and fixed known-red entries', () => {
    const root = repo({ entries: [redRow('tests/repo/x.test.ts', { kind: 'unit' }), redRow('tests/e2e/f.spec.ts', { status: 'fixed' }), redRow('tests/e2e/k.spec.ts')] });
    expect(redSpecs(root)).toEqual(['tests/e2e/k.spec.ts']);
  });
  it('lists owed reruns that name a spec, with the line suffix kept', () => {
    const root = repo(undefined, { entries: [owedRow('tests/e2e/o.spec.ts:12', 'owed'), owedRow('tests/e2e/p.spec.ts', 'owed')] });
    expect(redSpecs(root)).toEqual(['tests/e2e/o.spec.ts:12', 'tests/e2e/p.spec.ts']);
  });
  it('skips done owed entries and owed entries that are not a spec path', () => {
    const root = repo(undefined, { entries: [owedRow('tests/e2e/d.spec.ts', 'done'), owedRow('--grep', 'owed'), owedRow('docs/x.md', 'owed')] });
    expect(redSpecs(root)).toEqual([]);
  });
  it('combines known-red first, then owed', () => {
    const root = repo({ entries: [redRow('tests/e2e/k.spec.ts')] }, { entries: [owedRow('tests/e2e/o.spec.ts', 'owed')] });
    expect(redSpecs(root)).toEqual(['tests/e2e/k.spec.ts', 'tests/e2e/o.spec.ts']);
  });
  it('never throws on a malformed owed ledger and still returns known reds', () => {
    const root = repo({ entries: [redRow('tests/e2e/k.spec.ts')] }, { entries: [{ spec: 'tests/e2e/o.spec.ts' }] });
    expect(redSpecs(root)).toEqual(['tests/e2e/k.spec.ts']);
    expect(redSpecs(repo('not json', 'not json'), () => undefined)).toEqual([]);
  });
  it('warns visibly naming the file on a corrupt known-red file instead of silently returning none', () => {
    const lines: string[] = [];
    expect(redSpecs(repo('{"entries": [{"file": "a.spec.ts", "titleIncl'), (l) => lines.push(l))).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('RED');
    expect(lines[0]).toContain('known-red.json');
  });
  it('warns visibly naming the file on a corrupt or wrong-schema owed ledger', () => {
    for (const bad of ['{"entries": [', { entries: [{ spec: 'x' }] }, { nope: 1 }]) {
      const lines: string[] = [];
      expect(redSpecs(repo(undefined, bad), (l) => lines.push(l))).toEqual([]);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('RED');
      expect(lines[0]).toContain('tools/ci/owed-reruns.json');
    }
  });
  it('stays silent when the owed ledger is missing or valid', () => {
    const lines: string[] = [];
    redSpecs(repo(), (l) => lines.push(l));
    redSpecs(repo(undefined, { entries: [owedRow('tests/e2e/o.spec.ts', 'owed')] }), (l) => lines.push(l));
    expect(lines).toEqual([]);
  });
});
