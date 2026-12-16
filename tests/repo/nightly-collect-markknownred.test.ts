import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { main, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';

const SHA = 'e'.repeat(40);
let dir: string;

const spec = (title: string): unknown => ({ title, file: 'a.spec.ts', tests: [{ status: 'unexpected', results: [{ status: 'failed', error: { message: 'boom' } }] }] });

function deps(report: unknown): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-16T03:00:00Z'),
    run: (cmd, _a, _c, env): RunResult => {
      if (cmd === 'git') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
      const out = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
      if (out) writeFileSync(out, JSON.stringify(report));
      return { code: 1, stdout: '', stderr: '' };
    },
    out: () => undefined,
    err: () => undefined,
  };
}

function collectRed(titles: string[], recorded: string[]): boolean | undefined {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  mkdirSync(join(dir, 'repo', 'tools', 'ci'), { recursive: true });
  writeFileSync(join(dir, 'repo', 'tools/ci/known-red.json'), JSON.stringify({ entries: recorded.map((t) => ({ file: 'a.spec.ts', titleIncludes: t })) }));
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-2', '2026-12-16T02:00:00Z')));
  main(['collect'], deps({ suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs: titles.map(spec) }], stats: { unexpected: titles.length } }));
  return readEvidence(join(dir, 'gate', 'evidence.jsonl')).find((r) => r.check === 'e2e-full')?.knownRed;
}

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-mkr-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly collect marks knownRed through markKnownRed', () => {
  it('all failures recorded gives knownRed true', () => {
    expect(collectRed(['one', 'two'], ['one', 'two'])).toBe(true);
  });
  it('one unrecorded failure gives no knownRed', () => {
    expect(collectRed(['one', 'two'], ['one'])).toBeUndefined();
  });
  it('no failures listed gives no knownRed', () => {
    expect(collectRed([], [])).toBeUndefined();
  });
  it('the e2e-full row is built through markKnownRed, not an inline boolean', () => {
    const src = readFileSync(resolve('tools/ci/nightly-e2e.ts'), 'utf8');
    expect(src).toContain('markKnownRed(');
    expect(src).not.toContain('const knownRed = next.state');
  });
});
