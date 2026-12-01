/**
 * The one dual-write append for the run ledger. Lives beside (not inside) run-ledger.ts so it calls appendRun through the module
 * boundary, which lets the dual-write tests mock appendRun.
 */
import { appendRun, type RunRow } from './run-ledger';

export type SafeRow = Omit<RunRow, 'v' | 'event' | 'machine'> & Partial<Pick<RunRow, 'v' | 'event' | 'machine'>>;

/**
 * The one dual-write append: never throws and never changes an exit code or a status file (appendRun throws off macOS), and a
 * failure is one `run-ledger: append failed` stderr line. Defaults: v 1, event end, machine mac; a row's own fields win.
 */
export function appendRunSafe(dir: string, row: SafeRow): void {
  try {
    appendRun(dir, { v: 1, event: 'end', machine: 'mac', ...row });
  } catch (e) {
    process.stderr.write(`run-ledger: append failed (${row.kind} ${row.runId}): ${e instanceof Error ? e.message : String(e)}\n`);
  }
}
