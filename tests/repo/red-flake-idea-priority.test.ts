import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { PcRun } from '../../tools/ci/pc-run';
import { ideaText as flakeText } from '../../tools/ci/flake-idea';
import { addNotice, writeIdea, writeRunBrief } from '../../tools/ci/red-notices';
import { ideaText as triageText, type TriageResult } from '../../tools/ci/red-triage';

/** Generated idea files carry exactly one `priority:` front matter line (same regex as ideas-priority.test.ts). */
const priorities = (text: string): string[] => {
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  return [...front.matchAll(/^priority:[ \t]*(.*?)[ \t]*$/gm)].map((m) => m[1] ?? '');
};
const NOON = new Date(2026, 11, 8, 12, 0, 0);
const base = resolve(import.meta.dirname, '../../.scratch/red-flake-idea-priority');
let tmp = '';
afterEach(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});
const fresh = (): string => {
  rmSync(base, { recursive: true, force: true });
  tmp = mkdtempSync(join(resolve(base, '..'), 'rfip-'));
  return tmp;
};

describe('generated idea priority', () => {
  it('red notice idea is priority: high', () => {
    const dir = fresh();
    const n = addNotice(dir, { at: NOON, sha: 'abcdef0123', failed: ['tests/a.test.ts'], redmain: false });
    if (!n) throw new Error('no notice');
    expect(priorities(readFileSync(writeIdea(n, join(dir, 'b'), NOON), 'utf8'))).toEqual(['high']);
  });
  it('red run brief is priority: high', () => {
    const dir = fresh();
    const run: PcRun = { runId: 'job-42', kind: 'gate', sha: 'bbbbbbb1234', lastGreenSha: 'aaaaaaa9876', suspect: { from: 'aaaaaaa9876', to: 'bbbbbbb1234', count: 3 }, machine: 'pc', verdict: 'red', code: 1, failing: ['tests/a.test.ts:12'], logPath: 'x.log', stage: 'test', next: 'fix', finishedAt: NOON.toISOString() };
    const slug = writeRunBrief(run, join(dir, 'b'), NOON);
    expect(priorities(readFileSync(join(dir, 'b', `${slug ?? ''}.md`), 'utf8'))).toEqual(['high']);
  });
  it('red-triage idea is priority: high', () => {
    const r: TriageResult = { class: 'regression', suspects: [], ideaSlug: 'red-regression-abc', brief: 'Brief (S): x' };
    expect(priorities(triageText(r, 'abcdef0123', '2026-12-08'))).toEqual(['high']);
  });
  it('flaky spec idea is priority: low', () => {
    expect(priorities(flakeText('tests/e2e/a.spec.ts', [{ date: '2026-12-08', runs: 20, passes: 17 }], '2026-12-08'))).toEqual(['low']);
  });
});
