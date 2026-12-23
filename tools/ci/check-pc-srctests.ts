/**
 * check:pc precheck (exit 84, no PC submit): a changed tests/e2e spec whose static test count no longer matches its `srcTests` row in
 * tools/ci/e2e-durations.json (or that has no row) makes the builder-result CLI exit 1 on the PC (tests/repo/builder-result-file.test.ts:46),
 * wasting a 6-minute run (ko-fx-shot and own-element-fx, 2026-12-23). Check mode only: nothing is written; the message names the fix.
 * The counting and the stale test are the existing `staleSrcTests` / `missingSpecs` of e2e-durations.ts.
 */
import { missingSpecs, staleSrcTests } from './e2e-durations';
import { buildTestsIn, durationsPath, listSpecs, type Durations } from './touched-specs';
import { readFileSync } from 'node:fs';

/** check:pc exit code when a changed e2e spec has a stale or missing srcTests row. Unused elsewhere (mq-add guards use 78-83). */
export const CHECK_PC_STALE_SRCTESTS = 84;

const SPEC = /^tests\/e2e\/([^/]+\.spec\.ts)$/;

/** Pure: the changed e2e specs (relative to tests/e2e) that still exist on disk. */
export function changedE2eSpecs(changed: readonly string[], allSpecs: readonly string[]): string[] {
  return changed.map((p) => SPEC.exec(p)?.[1]).filter((s): s is string => s !== undefined && allSpecs.includes(s));
}

/** Pure: one line per stale or missing row of a changed spec, empty when the file is in sync. */
export function staleSrcTestsLines(changed: readonly string[], d: Durations, srcTestsOf: (spec: string) => number, allSpecs: readonly string[]): string[] {
  const only = changedE2eSpecs(changed, allSpecs);
  if (!only.length) return [];
  const rows = staleSrcTests(d, srcTestsOf, only).map((r) => `${r.spec}: recorded ${r.recorded ?? 'none'}, actual ${r.actual}`);
  const added = missingSpecs(d, [...allSpecs]).filter((s) => only.includes(s)).map((s) => `${s}: no row in ${durationsPath}`);
  const bad = [...rows, ...added];
  if (!bad.length) return [];
  return [`check:pc srcTests stale (${bad.join('; ')}); fix: corepack pnpm e2e:durations -- --sync-src --write --only ${only.join(',')} and commit ${durationsPath}`];
}

/** Real run from the working tree; null-safe when the json is unreadable (the PC job then reports it). */
export function realStaleSrcTestsLines(changed: readonly string[]): string[] {
  let d: Durations;
  try { d = JSON.parse(readFileSync(durationsPath, 'utf8')) as Durations; } catch { return []; }
  return staleSrcTestsLines(changed, d, buildTestsIn(), listSpecs());
}
