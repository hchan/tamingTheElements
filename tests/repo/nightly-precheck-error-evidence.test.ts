import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { precheck, type Deps } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('e');
let dir: string;

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'precheck-err-ev-'));
  mkdirSync(join(dir, 'repo'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly precheck error evidence (slice 5k, shadow)', () => {
  it('a precheck that throws appends an infra-lost gate-commit row', () => {
    const d: Deps = {
      env: {}, repo: join(dir, 'repo'), statusDir: join(dir, 'gate'), now: () => new Date('2026-12-11T21:00:00Z'),
      run: (cmd, args) => {
        if (cmd === 'git' && args[0] === 'rev-parse') return { code: 0, stdout: `${'f'.repeat(40)}\n`, stderr: '' };
        throw new Error('spawn failed');
      },
      out: () => undefined, err: () => undefined,
    };
    expect(precheck(d, join(dir, 'wt'), SHA)).toBe('error');
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl')).map((r) => [r.check, r.verdict, r.ranOn])).toEqual([['gate-commit', 'infra-lost', 'mac-nightly']]);
  });
});
