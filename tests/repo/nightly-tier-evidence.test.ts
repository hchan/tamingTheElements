import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { explainPush, pushable, readEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { proposeClose } from '../../tools/ci/known-red';
import { main, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
let dir: string;

function deps(): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-02T03:00:00Z'),
    run: (cmd, args, _cwd, env): RunResult => {
      if (cmd === 'git') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
      const out = env.PLAYWRIGHT_JSON_OUTPUT_FILE;
      if (args.includes('--pc-attach') && out) writeFileSync(out, JSON.stringify({ suites: [{ file: 'a.spec.ts', specs: [{ title: 't', tests: [{ status: 'expected', results: [] }] }] }], stats: {} }));
      return { code: 0, stdout: '', stderr: '' };
    },
    out: () => undefined,
    err: () => undefined,
  };
}

function collectWith(tier?: 'important' | 'rest'): EvidenceRow[] {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', '2026-12-02T02:00:00Z', undefined, tier)));
  expect(main(['collect'], deps())).toBe(0);
  return readEvidence(join(dir, 'gate', 'evidence.jsonl')).filter((r) => r.check === 'e2e-full');
}

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-tier-ev-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('collect coverage', () => {
  it('important tier writes coverage important', () => {
    expect(collectWith('important').map((r) => r.coverage)).toEqual(['important']);
  });
  it('rest tier writes coverage rest', () => {
    expect(collectWith('rest').map((r) => r.coverage)).toEqual(['rest']);
  });
  it('untiered stays full', () => {
    expect(collectWith().map((r) => r.coverage)).toEqual(['full']);
  });
});

describe('pushable by coverage', () => {
  const rc = { sha: SHA, tree: 'b'.repeat(40) };
  const row = (check: EvidenceRow['check'], coverage: EvidenceRow['coverage']): EvidenceRow => ({ ...rc, check, verdict: 'ok', coverage, ranOn: 'pc', at: 't', logRef: 'l' });
  it('important e2e is push proof, rest alone is not, gate-commit still needs full', () => {
    expect(pushable(rc, [row('gate-commit', 'full'), row('e2e-full', 'important')], true)).toBe(true);
    expect(pushable(rc, [row('gate-commit', 'full'), row('e2e-full', 'rest')], true)).toBe(false);
    expect(explainPush(rc, [row('gate-commit', 'full'), row('e2e-full', 'rest')], true)[0]).toContain('coverage is rest');
    expect(pushable(rc, [row('gate-commit', 'important'), row('e2e-full', 'full')], true)).toBe(false);
    expect(pushable(rc, [row('gate-commit', 'full'), row('e2e-full', 'full')], true)).toBe(true);
  });
});

describe('proposeClose with a tier', () => {
  it('skips entries whose spec was not in the tier; untiered closes all', () => {
    mkdirSync(join(dir, 'repo', 'tools/ci'), { recursive: true });
    mkdirSync(join(dir, 'status'), { recursive: true });
    const e = (file: string) => ({ file, titleIncludes: 't', firstSeen: '2026-11-28', status: 'open' });
    writeFileSync(join(dir, 'repo', 'tools/ci/known-red.json'), JSON.stringify({ schema: 1, entries: [e('tests/e2e/in.spec.ts'), e('tests/e2e/out.spec.ts')] }));
    const pass = { sha: 'a'.repeat(40), finishedAt: '2026-12-02T02:00:00Z' };
    const tiered = proposeClose(join(dir, 'repo'), join(dir, 'status'), pass, () => false, ['tests/e2e/in.spec.ts']);
    expect(tiered.map((x) => x.file)).toEqual(['tests/e2e/in.spec.ts']);
    expect((JSON.parse(readFileSync(join(dir, 'status', 'known-red-closable.json'), 'utf8')) as { closable: unknown[] }).closable).toHaveLength(1);
    expect(proposeClose(join(dir, 'repo'), join(dir, 'status'), pass, () => false)).toHaveLength(2);
  });
});
