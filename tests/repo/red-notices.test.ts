import { mkdirSync, readdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PcRun } from '../../tools/ci/pc-run';
import type { TriageResult } from '../../tools/ci/red-triage';
import { showCoord } from '../../tools/ci/coord-state';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { ackNotice, addNotice, briefText, readNotices, runBriefText, triageLine, writeIdea, writeRunBrief } from '../../tools/ci/red-notices';

let common: string;
let dir: string;
beforeEach(() => { common = mkdtempSync(join(resolve('.scratch'), 'red-notice-')); dir = join(common, 'tte-gate'); mkdirSync(dir, { recursive: true }); });
afterEach(() => { rmSync(common, { recursive: true, force: true }); });

// showCoord's default `unfinished` lists every linked worktree of the enclosing repo (the scratch dir sits inside the checkout) and runs
// two git calls per worktree: 139 s solo with 219 worktrees, minutes under load. Inject a stub; these tests never assert that block.
const show = (): string => showCoord(common, Date.now(), undefined, () => '(none)');
const NOON = new Date(2026, 10, 27, 12, 0);
function redQueue(): GateQueue {
  return {
    ready: () => Promise.resolve(true),
    submit: (id) => Promise.resolve(`raw-${id}`),
    poll: () => Promise.resolve(1),
    fetch: (_r, dest) => {
      mkdirSync(join(dest, 'fetch/.git/tte-gate'), { recursive: true });
      writeFileSync(join(dest, 'fetch/.git/tte-gate/gate-summary.json'), JSON.stringify({ steps: [{ name: 'test', ok: false, failingFiles: ['tests/a.test.ts', 'ssh://me@10.1.2.3/x'] }] }));
      return Promise.resolve();
    },
    cancel: () => Promise.resolve(),
  };
}
const deps = (q: GateQueue): Deps => {
  let n = 0;
  return { env: {}, repo: common, dir, now: () => NOON, mainSha: () => 'aaa1111', prepare: () => undefined, queue: q, optIn: () => true, newId: () => `id${String(++n)}`, out: () => undefined };
};

describe('red notices', () => {
  it('a red collect yields exactly one redacted notice that coord:show lists', async () => {
    const q = redQueue();
    await tick(deps(q)); // submit
    await tick(deps(q)); // collect red
    const n = readNotices(dir);
    expect(n).toHaveLength(1);
    expect(n[0]?.failed).toContain('tests/a.test.ts');
    const shown = show();
    expect(shown).toContain('== red notices ==');
    expect(shown).toContain('PC gate red');
    const section = shown.split('== ')[1] ?? '';
    expect(section).toContain('red notices');
    expect(section).not.toMatch(/10\.1\.2\.3/);
  });

  it('does not repeat the same failure set and ack hides it', () => {
    const o = { at: NOON, sha: 'abcdef0123', failed: ['x'], redmain: true };
    expect(addNotice(dir, o)).not.toBeNull();
    expect(addNotice(dir, o)).toBeNull();
    expect(show()).toContain('redmain:fix owns it');
    expect(ackNotice(dir, 'rn1')).toBe(true);
    expect(show()).toMatch(/== red notices ==\n\(none\)/);
  });

  it('brief lists failed files redacted; idea writes one valid ideas-queue file', () => {
    const n = addNotice(dir, { at: NOON, sha: 'abcdef0123', failed: ['tests/a.test.ts', 'ssh://me@10.1.2.3/x'], redmain: false });
    expect(n).not.toBeNull();
    if (!n) return;
    const brief = briefText(n);
    expect(brief).toContain('- tests/a.test.ts');
    expect(brief).toContain('pc:gate status');
    expect(brief).not.toMatch(/10\.1\.2\.3/);
    expect(brief).not.toMatch(/\bme@/);
    const bs = join(common, 'brainstorm');
    const file = writeIdea(n, bs, NOON);
    const text = readFileSync(file, 'utf8');
    expect(text.startsWith('---\n')).toBe(true);
    expect(text).toMatch(/^status: idea$/m);
    expect(text).toContain('tests/a.test.ts');
    expect(text).not.toMatch(/10\.1\.2\.3/);
    expect(text).not.toMatch(/\bme@/);
    expect(readdirSync(bs)).toHaveLength(1);
  });

  it('a red PcRun becomes one brief with runId, file:line, log path and suspect range, once per runId', () => {
    const run: PcRun = { runId: 'job-42', kind: 'gate', sha: 'bbbbbbb1234', lastGreenSha: 'aaaaaaa9876', suspect: { from: 'aaaaaaa9876', to: 'bbbbbbb1234', count: 3 }, machine: 'pc', verdict: 'red', code: 1, failing: ['tests/a.test.ts:12', 'ssh://me@10.1.2.3/x'], logPath: 'runs/job-42/gate.log', stage: 'test', next: 'fix', finishedAt: NOON.toISOString() };
    const text = runBriefText(run);
    for (const part of ['job-42', 'tests/a.test.ts:12', 'runs/job-42/gate.log', 'aaaaaaa..bbbbbbb', 'merged main']) expect(text).toContain(part);
    expect(text).not.toMatch(/10\.1\.2\.3/);
    const bs = join(common, 'brainstorm');
    expect(writeRunBrief(run, bs, NOON)).toBe('red-run-job-42');
    expect(writeRunBrief(run, bs, NOON)).toBeNull();
    expect(writeRunBrief({ ...run, briefSlug: 'x' }, bs, NOON)).toBeNull();
    expect(writeRunBrief({ ...run, runId: 'ok1', verdict: 'ok' }, bs, NOON)).toBeNull();
    expect(readdirSync(bs)).toEqual(['red-run-job-42.md']);
    expect(readFileSync(join(bs, 'red-run-job-42.md'), 'utf8')).toMatch(/^status: idea$/m);
  });

  describe('triageLine', () => {
    const tr = (over: Partial<TriageResult>): TriageResult => ({ class: 'regression', suspects: [], ideaSlug: 'red-x', brief: '', ...over });
    it('names the class, top suspect with the sha cut to 7, and the idea slug', () => {
      const line = triageLine(tr({ suspects: [{ sha: 'abcdef0123456789', subject: 'Break the thing', files: [] }, { sha: '1111111222', subject: 'other', files: [] }] }));
      expect(line).toBe('triage regression: top suspect abcdef0 Break the thing; idea red-x');
    });
    it('says no suspect when there are none', () => {
      expect(triageLine(tr({ class: 'flaky', ideaSlug: 'red-y' }))).toBe('triage flaky: no suspect; idea red-y');
    });
    it('redacts secret-like tokens, addresses and home paths in the subject', () => {
      const line = triageLine(tr({ suspects: [{ sha: 'abcdef0123', subject: 'use me@10.1.2.3 /Users/bob/x API_TOKEN=hunter2', files: [] }] }));
      expect(line).not.toMatch(/10\.1\.2\.3|\bme@|\/Users\/bob|hunter2/);
      expect(line).toContain('API_TOKEN=<redacted>');
    });
  });
});
