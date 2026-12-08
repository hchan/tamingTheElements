/** Typed per-stage results for the nightly job (rearch slice 5i, shadow mode: written to nightly-stages.jsonl, nothing reads them yet). Pure mappers onto result.ts. */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { NightlyStatus } from './nightly-status';
import type { PushStatus } from './nightly-push';
import { result, type Result } from './result';

export type PrecheckOutcome = 'pass' | 'fail' | 'error';
export type StageName = 'precheck' | 'collect' | 'push';

export const STAGES_FILE = 'nightly-stages.jsonl';

/** pass is ok, fail is red, an error (the check itself could not run) is infra-lost. */
export function precheckResult(o: PrecheckOutcome): Result {
  if (o === 'pass') return result('ok');
  return o === 'fail' ? result('red') : result('infra-lost');
}

/** The collected full run: pass ok, red red, not-run / pending / no status not-run (nothing learned). */
export function collectResult(s: NightlyStatus | undefined): Result {
  if (s?.state === 'pass') return result('ok', 'full', s.ranOn || undefined);
  if (s?.state === 'red') return result('red', 'full', s.ranOn || undefined);
  return result('not-run', 'full', s?.ranOn || undefined);
}

/** The push stage: pushed is ok (partial when untested commits stayed local), a night with nothing learned is not-run, any other unpushed night is red. */
export function pushResult(s: PushStatus | undefined): Result {
  if (!s) return result('not-run');
  if (s.pushed) return result('ok', (s.untestedLocal ?? 0) > 0 ? 'partial' : 'full');
  return s.verdict === 'not-run' ? result('not-run') : result('red');
}

export interface StageLine {
  readonly stage: StageName;
  readonly at: string;
  readonly verdict: Result['verdict'];
  readonly coverage: Result['coverage'];
  readonly ranOn?: string;
}

export function stageLine(stage: StageName, r: Result, at: string): StageLine {
  return { stage, at, verdict: r.verdict, coverage: r.coverage, ...(r.ranOn === undefined ? {} : { ranOn: r.ranOn }) };
}

/** Append one line per stage. Best effort: never throws. */
export function appendStages(statusDir: string, lines: readonly StageLine[]): void {
  try {
    mkdirSync(statusDir, { recursive: true });
    appendFileSync(join(statusDir, STAGES_FILE), lines.map((l) => `${JSON.stringify(l)}\n`).join(''));
  } catch {
    /* shadow record only */
  }
}
