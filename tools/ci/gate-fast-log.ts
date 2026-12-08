/** The per-worktree gate:fast log (idea gate-fast-writes-own-log): gate-fast writes it, builder-result reads it as the default `--gate-log`. */
import { join } from 'node:path';

export const GATE_FAST_LOG = join('.scratch', 'gate-fast.log');
export const NO_GATE_LOG = 'no gate log';

/** Pure: the log text, always ending with one `gate:fast exit <n>` line. */
export function gateFastLogText(output: string, code: number): string {
  return `${output.replace(/\n*$/, '\n')}gate:fast exit ${code}\n`;
}

/** Pure: the default log path for `--gate gate:fast` without `--gate-log`; undefined (record "no gate log") when missing or not newer than HEAD's commit time. */
export function defaultGateLog(gate: string, given: string | undefined, root: string, headCommitMs: number, mtimeMs: (p: string) => number | undefined): string | undefined {
  if (given && given !== 'none') return given;
  if (gate !== 'gate:fast') return given;
  const p = join(root, GATE_FAST_LOG);
  const m = mtimeMs(p);
  return m !== undefined && m > headCommitMs ? p : undefined;
}
