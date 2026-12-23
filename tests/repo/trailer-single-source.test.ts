import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Co-Authored-By trailer is defined once (TRAILER in tools/ci/merge-queue-args.ts); every other tool imports it.
const SOURCE = 'tools/ci/merge-queue-args.ts';
// Known literal still to be switched (file owned by another builder when this test landed). Must only shrink.
const PENDING = new Set(['tools/ci/nightly-fix-state.ts']);

function ts(p: string): string[] {
  if (!statSync(p).isDirectory()) return /\.ts$/.test(p) ? [p] : [];
  return readdirSync(p).flatMap((n) => ts(join(p, n)));
}

function literalTrailers(files: Record<string, string>): string[] {
  return Object.keys(files).filter((f) => f !== SOURCE && /Co-Authored-By/i.test(files[f] ?? ''));
}

describe('trailer single source', () => {
  it('flags a fixture with a literal trailer', () => {
    expect(literalTrailers({ 'tools/ci/x.ts': "const T = 'Co-Authored-By: A <a>'" })).toEqual(['tools/ci/x.ts']);
    expect(literalTrailers({ [SOURCE]: 'Co-Authored-By: A', 'tools/ci/y.ts': "import { TRAILER } from './merge-queue-args'" })).toEqual([]);
  });
  it('no tools/**/*.ts writes Co-Authored-By itself', () => {
    const files = Object.fromEntries(ts('tools').map((f) => [f, readFileSync(f, 'utf8')]));
    expect(literalTrailers(files).filter((f) => !PENDING.has(f))).toEqual([]);
  });
});
