import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pushLastGreen, type PushDeps } from '../../tools/ci/nightly-push';
import { secondChancePick, type HistoryGit } from '../../tools/ci/nightly-push-history';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

// Fixture of 2026-12-12 (measured by `nightly:push --dry-run`): last green full run c83d951 is already contained in origin/main,
// tonight's full run is red with new reds, the PC gate lastGreenSha is a fresh descendant of origin/main that main contains.
// Decision pinned: nothing is pushed (no e2e evidence for anything newer), the blocker says a fresh green full run is needed.
const GREEN = 'c83d951'.padEnd(40, '0');
const TONIGHT = '078f5c6'.padEnd(40, '0');
const PC = '7f7457d'.padEnd(40, '0');
const NOW = new Date('2026-12-12T02:00:00Z');
const green = JSON.stringify(finishStatus(pendingStatus(GREEN, 'raw-1', '2026-12-08T23:00:00Z'), 0, { passed: 3, failed: [], flaky: [] }, [], '2026-12-08T23:30:00Z', 'PC'));
const red = JSON.stringify(finishStatus(pendingStatus(TONIGHT, 'raw-2', '2026-12-11T23:00:00Z'), 1, { passed: 1, failed: [{ file: 'tests/e2e/a.spec.ts', title: 'x' }], flaky: [] }, [], '2026-12-12T00:30:00Z', 'PC'));
// Ancestry (a is an ancestor of b): GREEN is inside origin/main; PC descends origin/main and GREEN; main contains PC.
const anc = (a: string, b: string): boolean => (a === GREEN && b === 'origin/main') || (a === 'origin/main' && b === PC) || (a === GREEN && b === PC) || (a === PC && b === 'main');
const run: HistoryGit['run'] = (_c, args) => {
  if (args[0] === 'merge-base') return { code: anc(args[2] ?? '', args[3] ?? '') ? 0 : 1, stdout: '', stderr: '' };
  if (args[0] === 'show') return { code: 0, stdout: String(Math.floor((NOW.getTime() - 20 * 3_600_000) / 1000)), stderr: '' };
  return { code: 0, stdout: '3\n', stderr: '' };
};

describe('push decision for the 2026-12-12 state', () => {
  it('secondChancePick refuses as stale (contained), not the PC green', () => {
    const p = secondChancePick([green, red], TONIGHT, { env: {}, repo: '.', run }, { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'stale', sha: GREEN, staleBehind: true });
  });
  it('pushLastGreen records the blocker and runs no git push', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-today-'));
    try {
      const calls: string[][] = [];
      const d: PushDeps = {
        env: {},
        repo: dir,
        statusDir: dir,
        now: () => NOW,
        out: () => undefined,
        run: (c, args, cwd, env) => {
          calls.push([c, ...args]);
          return run(c, args, cwd, env);
        },
      };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green}\n${red}\n`);
      writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ lastGreenSha: PC }));
      pushLastGreen(d, TONIGHT, Date.now());
      const st = JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { pushed: boolean; blockers: string[] };
      expect(st.pushed).toBe(false);
      expect(st.blockers.join(' ')).toMatch(/no fresh target.*already contained in origin\/main.*fresh green full run/);
      expect(calls.some((c) => c.includes('push'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
