/** Appends one evidence row at the end of a gate run (rearch slice 5b; shadow: never throws, never changes the gate result). */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { appendEvidence, pruneEvidenceFile, type EvidenceCheck } from './evidence';
import { stampDir } from './gate-git';
import { resultFromExit } from './result';

export function recordGateEvidence(cwd: string, check: EvidenceCheck, exit: number, ranOn = 'mac-gate', logRef = ''): void {
  try {
    const git = (a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
    const sha = git(['rev-parse', 'HEAD']);
    const tree = git(['rev-parse', 'HEAD^{tree}']);
    if (!sha || !tree) return;
    const r = resultFromExit(exit, ranOn);
    // A run on a dirty tree did not test the committed tree: never full proof.
    const dirty = git(['status', '--porcelain']) !== '';
    const ledger = join(stampDir(cwd), 'evidence.jsonl');
    appendEvidence(
      { sha, tree, check, verdict: r.verdict, coverage: dirty ? 'partial' : r.coverage, ranOn, at: new Date().toISOString(), logRef: logRef || join(stampDir(cwd), 'gate-logs') },
      ledger,
    );
    pruneEvidenceFile(ledger, new Date().toISOString());
  } catch { /* the ledger is shadow only */ }
}
