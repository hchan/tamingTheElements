// Nightly fix loop, the per-night fix and verify loop (fixInner): prep (nightly-fix-prep.ts) then attempt and verify (nightly-fix-attempt.ts). nothing here imports nightly-fix.ts (the CLI entry, which re-exports the public names).
import { attemptAndVerify } from './nightly-fix-attempt';
import type { FailureResult } from './nightly-fix-logic';
import { prepNight } from './nightly-fix-prep';
import type { FixDeps, FixOpts, Life } from './nightly-fix-types';

export function fixInner(d: FixDeps, dry: boolean, opts: FixOpts, results: FailureResult[], life: Life): number {
  const ctx = prepNight(d, dry, opts, results, life);
  return typeof ctx === 'number' ? ctx : attemptAndVerify(ctx);
}
