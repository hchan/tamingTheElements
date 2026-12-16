/** The pre-submit gate:commit of the nightly (split out of nightly-e2e.ts for its 500-line cap; nightly-e2e re-exports `precheck`). */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { precheckRow } from './nightly-e2e-ledger';
import { noPushEnv, originUrl } from './nightly-fix-logic';
import { describePrecheck, makePrecheck, recordEvidence, PRECHECK_TIMEOUT_MS, writePrecheck } from './nightly-precheck';
import type { Deps } from './nightly-e2e';

/** Before the e2e is queued: gate:commit on the checked-out tip (no credentials, pushes disabled); the result goes to nightly-precheck.json. 'fail' means the caller must not submit. Never throws. */
export function precheck(d: Deps, wt: string, sha: string): 'pass' | 'fail' | 'error' {
  const pStart = d.now().toISOString();
  precheckRow(d.statusDir, 'start', sha, pStart);
  let gateCode: number | null = null; // the gate:commit exit, once known; an error after a red gate must still block the submit
  try {
    const o = d.run('git', ['remote', 'get-url', 'origin'], d.repo, d.env);
    const env = noPushEnv(d.env, originUrl(o));
    const inst = d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wt, env, PRECHECK_TIMEOUT_MS);
    // The hook tests read slo-status.json from TTE_SLO_DIR; the live shared one can be stale (2026-12-09), so the gate child gets a fresh empty dir (removed after, even on throw), as nightly-push does.
    let sloDir = '';
    let g = inst;
    try {
      if (inst.code === 0) {
        mkdirSync(join(d.repo, '.scratch'), { recursive: true });
        sloDir = mkdtempSync(join(d.repo, '.scratch', 'precheck-gate-slo-'));
        g = d.run('corepack', ['pnpm', 'gate:commit'], wt, { ...env, TTE_SLO_DIR: sloDir }, PRECHECK_TIMEOUT_MS);
      }
    } finally {
      if (sloDir) rmSync(sloDir, { recursive: true, force: true });
    }
    gateCode = g.code;
    const s = makePrecheck(sha, g.code === 0, d.now().toISOString(), g);
    mkdirSync(d.statusDir, { recursive: true });
    writePrecheck(d.statusDir, s);
    recordEvidence(d.statusDir, { sha, check: 'gate-commit', verdict: s.pass ? 'ok' : 'red', coverage: 'full', ranOn: 'mac-nightly', at: s.finishedAt, logRef: 'nightly-precheck.json' }, () => treeOf(d, sha));
    precheckRow(d.statusDir, 'end', sha, pStart, { endedAt: s.finishedAt, pass: s.pass, code: g.code, ...(s.pass ? {} : { reason: 'gate:commit failed' }) });
    for (const l of describePrecheck(s).slice(0, 1)) d.out(`nightly: ${l}\n`);
    return s.pass ? 'pass' : 'fail';
  } catch (e) {
    d.err(`nightly: precheck gate:commit not recorded (${e instanceof Error ? e.message : String(e)})\n`);
    recordEvidence(d.statusDir, { sha, check: 'gate-commit', verdict: 'infra-lost', coverage: 'partial', ranOn: 'mac-nightly', at: d.now().toISOString(), logRef: 'nightly-precheck.json' }, () => treeOf(d, sha));
    precheckRow(d.statusDir, 'end', sha, pStart, { endedAt: d.now().toISOString(), pass: false, reason: 'precheck error' });
    // A known-red gate blocks the submit even when the bookkeeping threw; a thrown gate run (result unknown) keeps its 'error' (nightly-e2e-cli test).
    return gateCode !== null && gateCode !== 0 ? 'fail' : 'error';
  }
}

/** `git rev-parse <sha>^{tree}`; '' on any failure (the evidence writer then skips the row). */
export function treeOf(d: Deps, sha: string): string {
  if (sha === '') return ''; // never build a bare `^{tree}` from an unresolved sha
  const r = d.run('git', ['rev-parse', `${sha}^{tree}`], d.repo, d.env);
  return r.code === 0 ? r.stdout.trim() : '';
}
