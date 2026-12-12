import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { COLLECT_CORRUPT_STATUS, main, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';

const SHA = 'e'.repeat(40);
let dir: string;

function deps(failTitles: string[] = []): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-12T03:00:00Z'),
    run: (cmd, _a, _c, env): RunResult => {
      if (cmd === 'git') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
      const out = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
      if (out && failTitles.length > 0) {
        const specs = failTitles.map((title) => ({ title, file: 'a.spec.ts', tests: [{ status: 'unexpected', results: [{ status: 'failed', error: { message: 'x' } }] }] }));
        writeFileSync(out, JSON.stringify({ suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs }], stats: { expected: 1, unexpected: failTitles.length, flaky: 0, skipped: 0 } }));
        return { code: 1, stdout: '', stderr: '' };
      }
      return { code: 0, stdout: '', stderr: '' };
    },
    out: () => undefined,
    err: () => undefined,
  };
}
const rows = () => readEvidence(join(dir, 'gate', 'evidence.jsonl')).filter((r) => r.check === 'e2e-full');

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-corrupt-ev-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'repo', 'tools', 'ci'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function knownRedFor(status: string, titles: string[]): boolean | undefined {
  const e = { file: 'tests/e2e/a.spec.ts', titleIncludes: 'boom', tier: 'P2', firstSeen: '2026-12-01', idea: 'x', status, note: '' };
  writeFileSync(join(dir, 'repo', 'tools', 'ci', 'known-red.json'), JSON.stringify({ schema: 1, entries: [e] }));
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', '2026-12-12T02:00:00Z')));
  rmSync(join(dir, 'gate', 'evidence.jsonl'), { force: true });
  main(['collect'], deps(titles));
  const r = rows();
  expect(r).toHaveLength(1);
  expect(r[0]?.verdict).toBe('red');
  return r[0]?.knownRed;
}

describe('nightly collect evidence rows (slice 5k, shadow)', () => {
  it('a corrupt status file appends an infra-lost partial e2e-full row and leaves the file alone', () => {
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), '{not json');
    expect(main(['collect'], deps())).toBe(COLLECT_CORRUPT_STATUS);
    const r = rows();
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ sha: SHA, verdict: 'infra-lost', coverage: 'partial' });
  });
  it('a missing status file appends no row', () => {
    main(['collect'], deps());
    expect(rows()).toEqual([]);
  });
  it('knownRed review: marked only when every failure matches an open known-red entry', () => {
    expect(knownRedFor('open', ['boom here'])).toBe(true);
  });
  it('knownRed review: a fixed entry, or an unrecorded failure beside a recorded one, is not marked', () => {
    expect(knownRedFor('fixed', ['boom here'])).toBeUndefined();
    expect(knownRedFor('open', ['boom here', 'other'])).toBeUndefined();
  });
});
